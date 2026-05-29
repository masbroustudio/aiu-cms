import { NextResponse } from "next/server";
import { getCurrentWorkspace } from "@/lib/workspace";
import { hasPermission, Permissions } from "@/lib/rbac";
import { createInvoice } from "@aiu/billing";
import { prisma } from "@aiu/db";
import { ulid } from "ulid";
import { rateLimit } from "@/lib/rate-limit";
import { topupSchema } from "@/lib/validations";

export async function POST(request: Request) {
  try {
    const ctx = await getCurrentWorkspace();

    if (!hasPermission(ctx.permissions, Permissions.BILLING_TOPUP)) {
      return NextResponse.json(
        { error: "Forbidden: billing:topup permission required" },
        { status: 403 }
      );
    }

    // Rate limit: 5 requests per minute per user
    const rateLimitResult = await rateLimit(`topup:${ctx.userId}`, 5, 60000);
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        {
          status: 429,
          headers: {
            "Retry-After": String(Math.ceil((rateLimitResult.resetAt - Date.now()) / 1000)),
          },
        }
      );
    }

    const body = await request.json();
    const parsed = topupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { packageId, amount } = parsed.data;

    let credits: bigint;
    let priceAmount: number;
    let resolvedPackageId: string | null = null;

    if (packageId) {
      const pkg = await prisma.tokenPackage.findUnique({
        where: { id: packageId },
      });
      if (!pkg || !pkg.active) {
        return NextResponse.json(
          { error: "Token package not found or inactive" },
          { status: 404 }
        );
      }
      credits = pkg.credits;
      priceAmount = Number(pkg.priceAmount);
      resolvedPackageId = pkg.id;
    } else if (amount) {
      const minTopup = parseInt(process.env.BILLING_MIN_TOPUP || "10000", 10);
      const maxTopup = parseInt(process.env.BILLING_MAX_TOPUP || "10000000", 10);

      if (amount < minTopup || amount > maxTopup) {
        return NextResponse.json(
          { error: `Amount must be between ${minTopup} and ${maxTopup}` },
          { status: 400 }
        );
      }

      credits = BigInt(amount) * 10n;
      priceAmount = amount;
    } else {
      return NextResponse.json(
        { error: "Either packageId or amount is required" },
        { status: 400 }
      );
    }

    const externalId = `topup_${ctx.workspaceId}_${ulid()}`;
    const currency = process.env.BILLING_CURRENCY || "IDR";
    const appUrl = process.env.APP_URL || "http://localhost:3000";

    const user = await prisma.user.findUnique({
      where: { id: ctx.userId },
      select: { email: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    const invoice = await createInvoice({
      externalId,
      amount: priceAmount,
      currency,
      payerEmail: user.email,
      description: `Top-up ${credits.toString()} credits`,
      successRedirectUrl: `${appUrl}/billing/success?ref=${externalId}`,
      failureRedirectUrl: `${appUrl}/billing/failed?ref=${externalId}`,
      invoiceDuration: 86400,
      metadata: {
        workspaceId: ctx.workspaceId,
        userId: ctx.userId,
        credits: credits.toString(),
      },
    });

    const payment = await prisma.payment.create({
      data: {
        workspaceId: ctx.workspaceId,
        userId: ctx.userId,
        packageId: resolvedPackageId,
        credits,
        amount: priceAmount,
        currency,
        provider: "xendit",
        externalId,
        xenditInvoiceId: invoice.id,
        invoiceUrl: invoice.invoiceUrl,
        status: "pending",
        expiresAt: new Date(invoice.expiryDate),
      },
    });

    return NextResponse.json({
      invoiceUrl: invoice.invoiceUrl,
      paymentId: payment.id,
      externalId,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Internal server error";
    const status = message.includes("Not authenticated") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
