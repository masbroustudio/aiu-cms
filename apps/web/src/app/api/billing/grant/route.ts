import { NextResponse } from "next/server";
import { getCurrentWorkspace } from "@/lib/workspace";
import { hasPermission, Permissions } from "@/lib/rbac";
import { prisma } from "@aiu/db";
import { ulid } from "ulid";

export async function POST(request: Request) {
  try {
    const ctx = await getCurrentWorkspace();

    if (!hasPermission(ctx.permissions, Permissions.SETTINGS_MANAGE)) {
      return NextResponse.json(
        { error: "Forbidden: settings:manage permission required" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { amount, reason } = body as {
      amount: number;
      reason: string;
    };

    if (!amount || amount <= 0) {
      return NextResponse.json(
        { error: "Amount must be a positive number" },
        { status: 400 }
      );
    }

    const MAX_GRANT_AMOUNT = 100_000_000;
    if (amount > MAX_GRANT_AMOUNT) {
      return NextResponse.json(
        { error: "Grant amount exceeds maximum allowed (100,000,000)" },
        { status: 400 }
      );
    }

    if (!reason) {
      return NextResponse.json(
        { error: "Reason is required" },
        { status: 400 }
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

    const idempotencyKey = `grant:${ulid()}`;
    const credits = BigInt(amount);
    const newBalance = wallet.balance + credits;

    await prisma.$transaction(async (tx) => {
      await tx.ledgerEntry.create({
        data: {
          walletId: wallet.id,
          type: "adjustment",
          amount: credits,
          reason: "manual",
          idempotencyKey,
          balanceAfter: newBalance,
        },
      });

      await tx.wallet.update({
        where: { id: wallet.id },
        data: { balance: newBalance },
      });

      await tx.auditLog.create({
        data: {
          action: "wallet.grant",
          workspaceId: ctx.workspaceId,
          actorId: ctx.userId,
          targetType: "wallet",
          targetId: wallet.id,
          metadata: {
            credits: credits.toString(),
            reason,
          },
        },
      });
    });

    return NextResponse.json({
      success: true,
      newBalance: newBalance.toString(),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Internal server error";
    const status = message.includes("Not authenticated") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
