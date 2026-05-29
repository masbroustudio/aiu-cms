import { NextResponse } from "next/server";
import { getCurrentWorkspace } from "@/lib/workspace";
import { hasPermission, Permissions } from "@/lib/rbac";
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

export async function PUT(request: Request) {
  try {
    const ctx = await getCurrentWorkspace();

    if (!hasPermission(ctx.permissions, Permissions.SETTINGS_MANAGE)) {
      return NextResponse.json(
        { error: "Forbidden: settings:manage permission required" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { lowBalanceThreshold, monthlyCap } = body as {
      lowBalanceThreshold?: number;
      monthlyCap?: number | null;
    };

    const wallet = await prisma.wallet.findUnique({
      where: { workspaceId: ctx.workspaceId },
    });

    if (!wallet) {
      return NextResponse.json(
        { error: "Wallet not found" },
        { status: 404 }
      );
    }

    const data: Record<string, unknown> = {};
    if (lowBalanceThreshold !== undefined) {
      data.lowBalanceThreshold = BigInt(lowBalanceThreshold);
    }
    if (monthlyCap !== undefined) {
      data.monthlyCap = monthlyCap === null ? null : BigInt(monthlyCap);
    }

    const updated = await prisma.wallet.update({
      where: { workspaceId: ctx.workspaceId },
      data,
    });

    return NextResponse.json({
      lowBalanceThreshold: updated.lowBalanceThreshold.toString(),
      monthlyCap: updated.monthlyCap?.toString() ?? null,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Internal server error";
    const status = message.includes("Not authenticated") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
