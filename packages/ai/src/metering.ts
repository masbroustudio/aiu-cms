import { prisma } from "@aiu/db";
import { checkLowBalance } from "@aiu/billing";
import type { BalanceCheckResult, CreditCalculation, DebitResult } from "./types";
import { estimateTokens } from "./token-estimator";

/**
 * Checks whether the workspace wallet has sufficient balance for the estimated cost.
 */
export async function checkBalance(
  workspaceId: string,
  estimatedCredits: bigint
): Promise<BalanceCheckResult> {
  const wallet = await prisma.wallet.findUnique({
    where: { workspaceId },
  });

  if (!wallet) {
    return { sufficient: false, balance: 0n, required: estimatedCredits };
  }

  return {
    sufficient: wallet.balance >= estimatedCredits,
    balance: wallet.balance,
    required: estimatedCredits,
  };
}

/**
 * Calculates the credits consumed by an AI request.
 * Formula: ceil((promptTokens * inRate + completionTokens * outRate) * creditMultiplier)
 */
export function calculateCredits(
  promptTokens: number,
  completionTokens: number,
  inRate: number,
  outRate: number,
  creditMultiplier: number
): CreditCalculation {
  const rawPromptCost = promptTokens * inRate;
  const rawCompletionCost = completionTokens * outRate;
  const rawTotal = (rawPromptCost + rawCompletionCost) * creditMultiplier;
  const totalCredits = BigInt(Math.ceil(rawTotal));

  return {
    promptCredits: BigInt(Math.ceil(rawPromptCost * creditMultiplier)),
    completionCredits: BigInt(Math.ceil(rawCompletionCost * creditMultiplier)),
    totalCredits,
  };
}

/**
 * Debits the workspace wallet after a successful AI request.
 * Uses a Prisma transaction with an idempotency key (ai_request ID) to prevent double-debiting.
 */
export async function debitWallet(
  workspaceId: string,
  credits: bigint,
  aiRequestId: string,
  userId: string
): Promise<DebitResult> {
  const result = await prisma.$transaction(async (tx) => {
    const wallet = await tx.wallet.findUnique({
      where: { workspaceId },
    });

    if (!wallet) {
      throw new Error(`Wallet not found for workspace: ${workspaceId}`);
    }

    // Check monthly cap inside transaction to prevent race conditions
    if (wallet.monthlyCap) {
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      const monthlyDebits = await tx.ledgerEntry.aggregate({
        where: {
          walletId: wallet.id,
          type: "debit",
          createdAt: { gte: startOfMonth },
        },
        _sum: { amount: true },
      });

      const monthlyUsed = monthlyDebits._sum.amount ?? 0n;
      if ((monthlyUsed + credits) > wallet.monthlyCap) {
        throw new Error("Monthly credit cap exceeded");
      }
    }

    const newBalance = wallet.balance - credits;

    // Prevent overdraft: reject debit if it would push balance below zero
    if (newBalance < 0n) {
      throw new Error("Insufficient balance for debit");
    }

    // Update wallet balance
    await tx.wallet.update({
      where: { id: wallet.id },
      data: { balance: newBalance },
    });

    // Create ledger entry with idempotency key
    const ledgerEntry = await tx.ledgerEntry.create({
      data: {
        walletId: wallet.id,
        type: "debit",
        amount: credits,
        balanceAfter: newBalance,
        reason: "ai_usage",
        refType: "ai_request",
        refId: aiRequestId,
        idempotencyKey: aiRequestId,
      },
    });

    return {
      ledgerEntryId: ledgerEntry.id,
      balanceAfter: newBalance,
    };
  });

  // Check low balance after debit (non-blocking)
  checkLowBalance(workspaceId, userId, result.balanceAfter).catch(() => {
    // Silently ignore notification errors
  });

  return result;
}

/**
 * Estimates the credit cost of an AI request before execution.
 * Uses gpt-tokenizer to estimate input tokens and the skill's maxOutputTokens for output estimate.
 */
export function estimateCost(
  inputText: string,
  maxOutputTokens: number,
  inRate: number,
  outRate: number,
  creditMultiplier: number
): bigint {
  const inputTokens = estimateTokens(inputText);
  const { totalCredits } = calculateCredits(
    inputTokens,
    maxOutputTokens,
    inRate,
    outRate,
    creditMultiplier
  );
  return totalCredits;
}
