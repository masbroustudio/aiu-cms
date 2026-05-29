import { NextResponse } from "next/server";
import { getCurrentWorkspace } from "@/lib/workspace";
import { prisma } from "@aiu/db";

export async function GET() {
  try {
    const ctx = await getCurrentWorkspace();

    const wallet = await prisma.wallet.findUnique({
      where: { workspaceId: ctx.workspaceId },
    });

    if (!wallet) {
      return NextResponse.json(
        { error: "Wallet not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      balance: wallet.balance.toString(),
      lowBalanceThreshold: wallet.lowBalanceThreshold.toString(),
      monthlyCap: wallet.monthlyCap?.toString() ?? null,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Internal server error";
    const status = message.includes("Not authenticated") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
