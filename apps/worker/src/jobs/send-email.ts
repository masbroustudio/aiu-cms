import type { Job } from "bullmq";
import {
  sendEmail,
  WelcomeEmail,
  InviteEmail,
  ReceiptEmail,
  PasswordResetEmail,
  LowBalanceEmail,
} from "@aiu/email";
import { createElement } from "react";

export interface SendEmailJobData {
  template: string;
  to: string;
  data: Record<string, any>;
}

const templates: Record<string, (props: any) => React.ReactElement> = {
  welcome: WelcomeEmail,
  invite: InviteEmail,
  receipt: ReceiptEmail,
  "password-reset": PasswordResetEmail,
  "low-balance": LowBalanceEmail,
};

const subjects: Record<string, (data: any) => string> = {
  welcome: () => "Welcome to AIU CMS - Verify your email",
  invite: (d) => `You've been invited to ${d.workspaceName}`,
  receipt: (d) => `Payment receipt - ${d.reference}`,
  "password-reset": () => "Reset your password",
  "low-balance": (d) => `Low balance alert for ${d.workspaceName}`,
};

export async function processSendEmail(
  job: Job<SendEmailJobData>
): Promise<void> {
  const { template, to, data } = job.data;

  const Component = templates[template];
  if (!Component) {
    throw new Error(`Unknown email template: ${template}`);
  }

  const subjectFn = subjects[template];
  const subject = subjectFn ? subjectFn(data) : "AIU CMS Notification";

  const element = createElement(Component, data);

  await sendEmail({ to, subject, react: element });

  console.log(`[email] Sent "${template}" to ${to}`);
}
