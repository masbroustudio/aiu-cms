"use server";

import { prisma } from "@aiu/db";
import { randomUUID } from "crypto";
import { getRedisConnection } from "@aiu/queue";
import { queueEmail } from "@/lib/email";

export async function forgotPasswordAction(formData: FormData) {
  const email = formData.get("email") as string;
  if (!email) return { error: "Email is required" };

  // Rate limit: 3 per email per hour using Redis
  const redis = getRedisConnection();
  const rateLimitKey = `password-reset:${email}`;
  const count = await redis.incr(rateLimitKey);
  if (count === 1) await redis.expire(rateLimitKey, 3600);
  if (count > 3) return { success: true }; // Silent - don't reveal rate limit

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return { success: true }; // Don't reveal if email exists

  const token = randomUUID();
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  await prisma.passwordResetToken.create({
    data: { userId: user.id, token, expiresAt },
  });

  // Queue password reset email
  const resetLink = `${process.env.APP_URL || "http://localhost:3000"}/reset-password?token=${token}`;
  try {
    await queueEmail("password-reset", email, {
      name: user.name,
      resetLink,
    });
  } catch {
    // Don't block if email queue fails
  }

  return { success: true };
}
