import type { CreateInvoiceParams, InvoiceResponse } from "./types";
import { getXenditAuth, XENDIT_BASE_URL } from "./xendit-client";
import { INVOICE_DURATION_SECONDS } from "./constants";

export async function createInvoice(
  params: CreateInvoiceParams
): Promise<InvoiceResponse> {
  const auth = getXenditAuth();

  const body = {
    external_id: params.externalId,
    amount: params.amount,
    currency: params.currency,
    payer_email: params.payerEmail,
    description: params.description,
    success_redirect_url: params.successRedirectUrl,
    failure_redirect_url: params.failureRedirectUrl,
    invoice_duration: params.invoiceDuration ?? INVOICE_DURATION_SECONDS,
    metadata: params.metadata,
  };

  const response = await fetch(`${XENDIT_BASE_URL}/v2/invoices`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: auth,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Xendit API error (${response.status}): ${errorText}`
    );
  }

  const data = await response.json();

  return {
    id: data.id,
    invoiceUrl: data.invoice_url,
    status: data.status,
    expiryDate: data.expiry_date,
  };
}
