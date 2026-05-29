import { render } from "@react-email/render";
import type { ReactElement } from "react";
import { transport, EMAIL_FROM } from "./transport.js";

export interface SendEmailOptions {
  to: string;
  subject: string;
  react: ReactElement;
}

export async function sendEmail(options: SendEmailOptions): Promise<void> {
  const html = await render(options.react);

  await transport.sendMail({
    from: EMAIL_FROM,
    to: options.to,
    subject: options.subject,
    html,
  });
}

export { transport, EMAIL_FROM } from "./transport.js";
export { WelcomeEmail } from "./templates/welcome.js";
export { InviteEmail } from "./templates/invite.js";
export { ReceiptEmail } from "./templates/receipt.js";
export { PasswordResetEmail } from "./templates/password-reset.js";
export { LowBalanceEmail } from "./templates/low-balance.js";
