import { NextResponse } from "next/server";
import { verifyCallbackToken, mapXenditStatus } from "@aiu/billing";
import type { XenditWebhookPayload } from "@aiu/billing";
import { prisma } from "@aiu/db";
import { createNotification } from "@/lib/notifications";
import { queueEmail } from "@/lib/email";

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

    // Atomic idempotency: try to create the webhook event, catch unique constraint violation
    let webhookEvent;
    try {
      webhookEvent = await prisma.webhookEvent.create({
        data: {
          source: "xendit",
          eventType: body.status,
          externalId: body.external_id,
          payload: bodyJson,
          status: "received",
        },
      });
    } catch (error: unknown) {
      // P2002 = unique constraint violation (duplicate event)
      if (
        error instanceof Error &&
        "code" in error &&
        (error as { code: string }).code === "P2002"
      ) {
        // Event already exists - check if it was processed
        const existingEvent = await prisma.webhookEvent.findUnique({
          where: { externalId: body.external_id },
        });
        if (existingEvent && existingEvent.status === "processed") {
          return NextResponse.json({ received: true }, { status: 200 });
        }
        // Event exists but not processed - re-attempt processing below
        if (existingEvent) {
          webhookEvent = existingEvent;
        } else {
          return NextResponse.json({ received: true }, { status: 200 });
        }
      } else {
        // Unexpected database error - return 500 so Xendit retries
        throw error;
      }
    }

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

        // 6. Create notification for payment success
        await createNotification({
          workspaceId: payment.workspaceId,
          userId: payment.userId,
          type: "payment_success",
          title: "Payment successful",
          body: `Your payment of ${payment.amount} has been processed. ${payment.credits} credits have been added to your wallet.`,
          metadata: {
            paymentId: payment.id,
            amount: payment.amount.toString(),
            credits: payment.credits.toString(),
          },
        });

        // Queue receipt email
        try {
          const user = await prisma.user.findUnique({ where: { id: payment.userId }, select: { email: true, name: true } });
          if (user?.email) {
            await queueEmail("receipt", user.email, {
              amount: payment.amount.toString(),
              currency: payment.currency,
              credits: payment.credits.toString(),
              date: new Date().toISOString(),
              reference: payment.externalId,
            });
          }
        } catch {
          // Don't block webhook processing if email queue fails
        }

        // Mark webhook event as processed
        await prisma.webhookEvent.update({
          where: { id: webhookEvent.id },
          data: { status: "processed", processedAt: new Date() },
        });
      } else {
        // Payment not found for a paid webhook - mark as failed to avoid silent loss
        console.warn(
          `Webhook paid event received but no matching payment found: external_id=${body.external_id}, xendit_id=${body.id}`
        );
        await prisma.webhookEvent.update({
          where: { id: webhookEvent.id },
          data: { status: "failed", processedAt: new Date() },
        });
      }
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
    // Return 500 for unexpected errors so Xendit retries
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
