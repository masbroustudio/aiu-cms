import nodemailer from "nodemailer";

function createTransport() {
  const smtpUrl = process.env.SMTP_URL;
  const smtpHost = process.env.SMTP_HOST;

  if (smtpHost) {
    return nodemailer.createTransport({
      host: smtpHost,
      port: Number(process.env.SMTP_PORT || 587),
      auth:
        process.env.SMTP_USER && process.env.SMTP_PASS
          ? {
              user: process.env.SMTP_USER,
              pass: process.env.SMTP_PASS,
            }
          : undefined,
    });
  }

  if (smtpUrl) {
    return nodemailer.createTransport(smtpUrl);
  }

  // Fallback: local dev SMTP (e.g., Mailpit)
  return nodemailer.createTransport({
    host: "localhost",
    port: 1025,
  });
}

export const transport = createTransport();

export const EMAIL_FROM =
  process.env.EMAIL_FROM || "AIU CMS <no-reply@localhost>";
