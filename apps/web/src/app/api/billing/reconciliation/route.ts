import { NextResponse } from "next/server";
import { getCurrentWorkspace } from "@/lib/workspace";
import { hasPermission, Permissions } from "@/lib/rbac";
import { prisma } from "@aiu/db";

export async function POST() {
  try {
    const ctx = await getCurrentWorkspace();

    if (!hasPermission(ctx.permissions, Permissions.SETTINGS_MANAGE)) {
      return NextResponse.json(
        { error: "Forbidden: settings:manage permission required" },
        { status: 403 }
      );
    }

    const wallet = await prisma.wallet.findUnique({
      where: { workspaceId: ctx.workspaceId },
    });

    if (!wallet) {
      return NextResponse.json(
        { error: "Wallet not found" },
        { status: 404 }
      );
    }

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
    }

    // Find paid payments without corresponding ledger entry
    const paidPayments = await prisma.payment.findMany({
      where: {
        workspaceId: ctx.workspaceId,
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
    let replays = 0;
    for (const payment of missingPayments) {
      const idempotencyKey = `xendit:${payment.xenditInvoiceId || payment.externalId}`;

      // Check if already exists (idempotency)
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
        replays++;
      }
    }

    // Expire stale pending payments
    const now = new Date();
    const expiredResult = await prisma.payment.updateMany({
      where: {
        workspaceId: ctx.workspaceId,
        status: "pending",
        expiresAt: { lt: now },
      },
      data: { status: "expired" },
    });

    // Re-fetch wallet for updated balance
    const updatedWallet = await prisma.wallet.findUnique({
      where: { workspaceId: ctx.workspaceId },
    });

    return NextResponse.json({
      mismatches: mismatch ? 1 : 0,
      replays,
      expiredCount: expiredResult.count,
      walletBalance: updatedWallet?.balance.toString() ?? "0",
      computedBalance: computedBalance.toString(),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Internal server error";
    const status = message.includes("Not authenticated") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
