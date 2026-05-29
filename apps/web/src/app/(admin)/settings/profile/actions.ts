"use server";

import { prisma } from "@aiu/db";
import { auth } from "@/lib/auth";
import { verify, hash } from "@node-rs/argon2";
import { revalidatePath } from "next/cache";

export async function getProfile() {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Not authenticated");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      avatarUrl: true,
    },
  });

  if (!user) {
    throw new Error("User not found");
  }

  return user;
}

export async function updateProfile(data: {
  name: string;
}): Promise<{ success: boolean } | { error: string }> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { error: "Not authenticated" };
    }

    await prisma.user.update({
      where: { id: session.user.id },
      data: { name: data.name },
    });

    revalidatePath("/settings/profile");
    return { success: true };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Failed to update profile",
    };
  }
}

export async function changePassword(data: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ success: boolean } | { error: string }> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { error: "Not authenticated" };
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { passwordHash: true },
    });

    if (!user || !user.passwordHash) {
      return { error: "User not found or no password set" };
    }

    const valid = await verify(user.passwordHash, data.currentPassword);
    if (!valid) {
      return { error: "Current password is incorrect" };
    }

    if (data.newPassword.length < 8) {
      return { error: "New password must be at least 8 characters" };
    }

    const newHash = await hash(data.newPassword);
    await prisma.user.update({
      where: { id: session.user.id },
      data: { passwordHash: newHash },
    });

    revalidatePath("/settings/profile");
    return { success: true };
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : "Failed to change password",
    };
  }
}
