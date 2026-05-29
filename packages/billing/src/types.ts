export interface CreateInvoiceParams {
  externalId: string;
  amount: number;
  currency: string;
  payerEmail: string;
  description: string;
  successRedirectUrl?: string;
  failureRedirectUrl?: string;
  invoiceDuration?: number;
  metadata?: Record<string, string>;
}

export interface InvoiceResponse {
  id: string;
  invoiceUrl: string;
  status: string;
  expiryDate: string;
}

export interface XenditWebhookPayload {
  id: string;
  external_id: string;
  status: string;
  amount: number;
  paid_amount: number;
  payer_email: string;
  description: string;
  payment_method: string;
  payment_channel: string;
  payment_destination: string;
  paid_at: string;
  merchant_name: string;
  currency: string;
  metadata?: Record<string, string>;
}

export type PaymentChannel =
  | "BCA_VA"
  | "MANDIRI_VA"
  | "BRI_VA"
  | "BNI_VA"
  | "PERMATA_VA"
  | "OVO"
  | "DANA"
  | "LINKAJA"
  | "SHOPEEPAY"
  | "QRIS"
  | "CREDIT_CARD"
  | "ALFAMART"
  | "INDOMARET";
