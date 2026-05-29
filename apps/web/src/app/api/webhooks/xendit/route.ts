import { NextResponse } from "next/server";
import { verifyCallbackToken, mapXenditStatus } from "@aiu/billing";
import type { XenditWebhookPayload } from "@aiu/billing";
import { prisma } from "@aiu/db";

export async function POST(request: Request) {
  try {
    const callbackToken = request.headers.get("x-callback-token");
    if (!callbackToken || !verifyCallbackToken(callbackToken)) {
      return NextResponse.json(
        { error: "Invalid callback token" },
        { status: 401 }
      );
    }

    const body = (await request.json()) as XenditWebhookPayload;
    const bodyJson = JSON.parse(JSON.stringify(body));

    // Idempotency check
    const existingEvent = await prisma.webhookEvent.findUnique({
      where: { externalId: body.external_id },
    });

    if (existingEvent && existingEvent.status === "processed") {
      return NextResponse.json({ received: true }, { status: 200 });
    }

    // Insert webhook event
    const webhookEvent = await prisma.webhookEvent.create({
      data: {
        source: "xendit",
        eventType: body.status,
        externalId: body.external_id,
        payload: bodyJson,
        status: "received",
      },
    });

    const mappedStatus = mapXenditStatus(body.status);

    if (mappedStatus === "paid") {
      const payment = await prisma.payment.findFirst({
        where: {
          OR: [
            { externalId: body.external_id },
            { xenditInvoiceId: body.id },
          ],
        },
      });

      if (payment) {
        await prisma.$transaction(async (tx) => {
          // 1. Update payment
          await tx.payment.update({
            where: { id: payment.id },
            data: {
              status: "paid",
              paidAt: new Date(),
              channel: body.payment_channel,
              rawCallback: bodyJson,
            },
          });

          // 2. Find wallet
          const wallet = await tx.wallet.findUnique({
            where: { workspaceId: payment.workspaceId },
          });

          if (!wallet) {
            throw new Error(`Wallet not found for workspace: ${payment.workspaceId}`);
          }

          const newBalance = wallet.balance + payment.credits;

          // 3. Create ledger entry
          await tx.ledgerEntry.create({
            data: {
              walletId: wallet.id,
              type: "credit",
              amount: payment.credits,
              reason: "topup",
              refType: "payment",
              refId: payment.id,
              idempotencyKey: `xendit:${body.id}`,
              balanceAfter: newBalance,
            },
          });

          // 4. Update wallet balance
          await tx.wallet.update({
            where: { id: wallet.id },
            data: { balance: newBalance },
          });

          // 5. Create audit log
          await tx.auditLog.create({
            data: {
              action: "wallet.topup",
              workspaceId: payment.workspaceId,
              actorId: payment.userId,
              targetType: "payment",
              targetId: payment.id,
              metadata: {
                credits: payment.credits.toString(),
                amount: payment.amount.toString(),
              },
            },
          });
        });
      }

      // Mark webhook event as processed
      await prisma.webhookEvent.update({
        where: { id: webhookEvent.id },
        data: { status: "processed", processedAt: new Date() },
      });
    } else if (mappedStatus === "expired" || mappedStatus === "failed") {
      // Update payment status
      await prisma.payment.updateMany({
        where: {
          OR: [
            { externalId: body.external_id },
            { xenditInvoiceId: body.id },
          ],
        },
        data: {
          status: mappedStatus,
          rawCallback: bodyJson,
        },
      });

      // Mark webhook event as processed
      await prisma.webhookEvent.update({
        where: { id: webhookEvent.id },
        data: { status: "processed", processedAt: new Date() },
      });
    }

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (error) {
    console.error("Webhook error:", error);
    return NextResponse.json({ received: true }, { status: 200 });
  }
}
