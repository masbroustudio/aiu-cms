import { prisma } from "@aiu/db";

/**
 * Checks if wallet balance is below the low balance threshold.
 * If so, creates a notification (max one per day to avoid spam).
 */
export async function checkLowBalance(
  workspaceId: string,
  userId: string,
  currentBalance: bigint
): Promise<void> {
  const wallet = await prisma.wallet.findUnique({
    where: { workspaceId },
    select: { lowBalanceThreshold: true },
  });

  if (!wallet) return;

  // Only alert if below threshold
  if (currentBalance >= wallet.lowBalanceThreshold) return;

  // Check if we already sent a low_balance notification in the last 24 hours
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const recentNotification = await prisma.notification.findFirst({
    where: {
      workspaceId,
      userId,
      type: "low_balance",
      createdAt: { gte: oneDayAgo },
    },
  });

  if (recentNotification) return; // Already notified recently

  // Create notification
  await prisma.notification.create({
    data: {
      workspaceId,
      userId,
      type: "low_balance",
      title: "Low Credit Balance",
      body: `Your credit balance is low (${currentBalance.toString()} credits remaining). Consider topping up to continue using AI features.`,
      metadata: {
        balance: currentBalance.toString(),
        threshold: wallet.lowBalanceThreshold.toString(),
      },
    },
  });
}
