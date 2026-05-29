import type { Job } from "bullmq";
import { prisma } from "@aiu/db";

export async function processReconciliation(_job: Job): Promise<void> {
  const wallets = await prisma.wallet.findMany({
    include: { workspace: { select: { id: true, name: true } } },
  });

  if (wallets.length === 0) {
    console.log("[reconciliation] No wallets found");
    return;
  }

  let totalMismatches = 0;
  let totalReplays = 0;
  let totalExpired = 0;

  for (const wallet of wallets) {
    const workspaceId = wallet.workspaceId;

    // Recompute balance from ledger entries
    const entries = await prisma.ledgerEntry.findMany({
      where: { walletId: wallet.id },
    });

    let computedBalance = 0n;
    for (const entry of entries) {
      if (
        entry.type === "credit" ||
        entry.type === "grant" ||
        entry.type === "adjustment"
      ) {
        computedBalance += entry.amount;
      } else if (entry.type === "debit" || entry.type === "refund") {
        computedBalance -= entry.amount;
      }
    }

    const mismatch = wallet.balance !== computedBalance;

    // Correct wallet balance if mismatch detected
    if (mismatch) {
      await prisma.wallet.update({
        where: { id: wallet.id },
        data: { balance: computedBalance },
      });
      totalMismatches++;
      console.log(
        `[reconciliation] Fixed mismatch for workspace "${wallet.workspace.name}" (${workspaceId}): was ${wallet.balance}, now ${computedBalance}`
      );
    }

    // Find paid payments without corresponding ledger entry
    const paidPayments = await prisma.payment.findMany({
      where: {
        workspaceId,
        status: "paid",
      },
    });

    const existingRefs = new Set(
      entries
        .filter((e) => e.refType === "payment" && e.refId)
        .map((e) => e.refId)
    );

    const missingPayments = paidPayments.filter(
      (p) => !existingRefs.has(p.id)
    );

    // Replay missing credits
    for (const payment of missingPayments) {
      const idempotencyKey = `xendit:${payment.xenditInvoiceId || payment.externalId}`;

      const exists = await prisma.ledgerEntry.findUnique({
        where: { idempotencyKey },
      });

      if (!exists) {
        await prisma.$transaction(async (tx) => {
          const currentWallet = await tx.wallet.findUnique({
            where: { id: wallet.id },
          });
          if (!currentWallet) return;

          const newBalance = currentWallet.balance + payment.credits;

          await tx.ledgerEntry.create({
            data: {
              walletId: wallet.id,
              type: "credit",
              amount: payment.credits,
              reason: "topup",
              refType: "payment",
              refId: payment.id,
              idempotencyKey,
              balanceAfter: newBalance,
            },
          });

          await tx.wallet.update({
            where: { id: wallet.id },
            data: { balance: newBalance },
          });
        });
        totalReplays++;
      }
    }

    // Expire stale pending payments
    const now = new Date();
    const expiredResult = await prisma.payment.updateMany({
      where: {
        workspaceId,
        status: "pending",
        expiresAt: { lt: now },
      },
      data: { status: "expired" },
    });
    totalExpired += expiredResult.count;
  }

  console.log(
    `[reconciliation] Complete: ${wallets.length} wallet(s) checked, ${totalMismatches} mismatch(es) fixed, ${totalReplays} replay(s), ${totalExpired} payment(s) expired`
  );
}
