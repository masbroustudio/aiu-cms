import { prisma } from "@aiu/db";

export interface MonthlyCapCheck {
  allowed: boolean;
  monthlyUsed: bigint;
  monthlyCap: bigint | null;
  remaining: bigint | null;
}

/**
 * Checks if the workspace has exceeded its monthly credit cap.
 * Returns whether the debit is allowed and current monthly usage.
 */
export async function checkMonthlyCap(
  workspaceId: string,
  creditsToDebit: bigint
): Promise<MonthlyCapCheck> {
  const wallet = await prisma.wallet.findUnique({
    where: { workspaceId },
    select: { id: true, monthlyCap: true },
  });

  if (!wallet || !wallet.monthlyCap) {
    // No cap set, always allowed
    return { allowed: true, monthlyUsed: 0n, monthlyCap: null, remaining: null };
  }

  // Sum this month's debit entries
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const monthlyDebits = await prisma.ledgerEntry.aggregate({
    where: {
      walletId: wallet.id,
      type: "debit",
      createdAt: { gte: startOfMonth },
    },
    _sum: { amount: true },
  });

  const monthlyUsed = monthlyDebits._sum.amount ?? 0n;
  const remaining = wallet.monthlyCap - monthlyUsed;
  const allowed = (monthlyUsed + creditsToDebit) <= wallet.monthlyCap;

  return {
    allowed,
    monthlyUsed,
    monthlyCap: wallet.monthlyCap,
    remaining: remaining > 0n ? remaining : 0n,
  };
}
