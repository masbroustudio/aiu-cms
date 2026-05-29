export const XENDIT_BASE_URL = "https://api.xendit.co";

export function getXenditAuth(): string {
  const secretKey = process.env.XENDIT_SECRET_KEY;
  if (!secretKey) {
    throw new Error("XENDIT_SECRET_KEY environment variable is not set");
  }
  return "Basic " + Buffer.from(secretKey + ":").toString("base64");
}
