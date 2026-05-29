"use server";

import { prisma } from "@aiu/db";
import { hash } from "@node-rs/argon2";

export async function resetPasswordAction(token: string, newPassword: string) {
  if (!token || !newPassword) return { error: "Invalid request" };
  if (newPassword.length < 8)
    return { error: "Password must be at least 8 characters" };

  const resetToken = await prisma.passwordResetToken.findUnique({
    where: { token },
    include: { user: true },
  });

  if (!resetToken) return { error: "Invalid or expired reset link" };
  if (resetToken.expiresAt < new Date()) {
    await prisma.passwordResetToken.delete({ where: { id: resetToken.id } });
    return { error: "Reset link has expired" };
  }

  const passwordHash = await hash(newPassword);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: resetToken.userId },
      data: { passwordHash },
    }),
    prisma.passwordResetToken.delete({ where: { id: resetToken.id } }),
  ]);

  return { success: true };
}
