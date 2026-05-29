import { NextResponse } from "next/server";
import { getCurrentWorkspace } from "@/lib/workspace";
import { prisma } from "@aiu/db";

export async function GET(request: Request) {
  try {
    const ctx = await getCurrentWorkspace();

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "20", 10)));
    const status = searchParams.get("status");

    const where: Record<string, unknown> = {
      workspaceId: ctx.workspaceId,
    };

    if (status) {
      where.status = status;
    }

    const [payments, total] = await Promise.all([
      prisma.payment.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.payment.count({ where }),
    ]);

    const serialized = payments.map((p) => ({
      id: p.id,
      status: p.status,
      amount: Number(p.amount),
      credits: p.credits.toString(),
      currency: p.currency,
      channel: p.channel,
      paidAt: p.paidAt,
      invoiceUrl: p.invoiceUrl,
      externalId: p.externalId,
      createdAt: p.createdAt,
    }));

    return NextResponse.json({
      payments: serialized,
      total,
      page,
      limit,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Internal server error";
    const status = message.includes("Not authenticated") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
