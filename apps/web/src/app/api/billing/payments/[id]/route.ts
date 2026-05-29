import { NextResponse } from "next/server";
import { getCurrentWorkspace } from "@/lib/workspace";
import { prisma } from "@aiu/db";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await getCurrentWorkspace();
    const { id } = await params;

    const payment = await prisma.payment.findFirst({
      where: { id, workspaceId: ctx.workspaceId },
    });

    if (!payment) {
      return NextResponse.json(
        { error: "Payment not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      id: payment.id,
      status: payment.status,
      amount: Number(payment.amount),
      credits: payment.credits.toString(),
      currency: payment.currency,
      channel: payment.channel,
      paidAt: payment.paidAt,
      invoiceUrl: payment.invoiceUrl,
      externalId: payment.externalId,
      createdAt: payment.createdAt,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Internal server error";
    const status = message.includes("Not authenticated") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
