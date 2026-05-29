import type { PaymentStatus } from "@aiu/db";

export function verifyCallbackToken(headerToken: string): boolean {
  const expectedToken = process.env.XENDIT_CALLBACK_TOKEN;
  if (!expectedToken) {
    throw new Error("XENDIT_CALLBACK_TOKEN environment variable is not set");
  }
  return headerToken === expectedToken;
}

export function mapXenditStatus(xenditStatus: string): PaymentStatus {
  switch (xenditStatus.toUpperCase()) {
    case "PAID":
    case "SETTLED":
      return "paid";
    case "EXPIRED":
      return "expired";
    case "FAILED":
    case "VOIDED":
      return "failed";
    default:
      return "pending";
  }
}
