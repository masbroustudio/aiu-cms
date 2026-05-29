"use server";

import { prisma, UserStatus } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { requirePermission, Permissions } from "@/lib/rbac";
import { hash } from "@node-rs/argon2";
import { revalidatePath } from "next/cache";
import { createAuditLog } from "@/lib/audit";
import { queueEmail } from "@/lib/email";

export async function getWorkspaceUsers() {
  const { userId, workspaceId } = await getCurrentWorkspace();
  await requirePermission(userId, workspaceId, Permissions.USERS_MANAGE);

  const userWorkspaces = await prisma.userWorkspace.findMany({
    where: { workspaceId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          avatarUrl: true,
        },
      },
      role: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  return userWorkspaces;
}

export async function getWorkspaceRoles() {
  const { workspaceId } = await getCurrentWorkspace();

  const roles = await prisma.role.findMany({
    where: { workspaceId },
    select: { id: true, name: true },
  });

  return roles;
}

export async function inviteUser(
  email: string,
  roleId: string
): Promise<{ success: boolean } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.USERS_MANAGE);

    // Check if user already exists
    let user = await prisma.user.findUnique({ where: { email } });

    if (user) {
      // Check if already in workspace
      const existing = await prisma.userWorkspace.findUnique({
        where: {
          userId_workspaceId: { userId: user.id, workspaceId },
        },
      });
      if (existing) {
        return { error: "User is already a member of this workspace" };
      }
    } else {
      // Create user with invited status and a random placeholder password
      const placeholderHash = await hash(`invited-${Date.now()}-${Math.random()}`);
      user = await prisma.user.create({
        data: {
          email,
          name: email.split("@")[0] || email,
          passwordHash: placeholderHash,
          status: UserStatus.invited,
        },
      });
    }

    // Assign to workspace with role
    await prisma.userWorkspace.create({
      data: {
        userId: user.id,
        workspaceId,
        roleId,
      },
    });

    await createAuditLog({
      workspaceId,
      actorId: userId,
      action: "user.invite",
      targetType: "user",
      targetId: user.id,
      metadata: { email, roleId },
    });

    // Queue invite email
    try {
      const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId }, select: { name: true } });
      const inviter = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
      const inviteUrl = `${process.env.APP_URL || "http://localhost:3000"}/login`;
      await queueEmail("invite", email, {
        inviterName: inviter?.name || "Someone",
        workspaceName: workspace?.name || "Workspace",
        inviteUrl,
      });
    } catch {
      // Don't block invite if email queue fails
    }

    revalidatePath("/settings/users");
    return { success: true };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Failed to invite user",
    };
  }
}

export async function changeUserRole(
  targetUserId: string,
  roleId: string
): Promise<{ success: boolean } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.USERS_MANAGE);

    await prisma.userWorkspace.update({
      where: {
        userId_workspaceId: { userId: targetUserId, workspaceId },
      },
      data: { roleId },
    });

    await createAuditLog({
      workspaceId,
      actorId: userId,
      action: "user.change_role",
      targetType: "user",
      targetId: targetUserId,
      metadata: { roleId },
    });

    revalidatePath("/settings/users");
    return { success: true };
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : "Failed to change user role",
    };
  }
}

export async function disableUser(
  targetUserId: string
): Promise<{ success: boolean } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.USERS_MANAGE);

    if (targetUserId === userId) {
      return { error: "Cannot disable your own account" };
    }

    await prisma.user.update({
      where: { id: targetUserId },
      data: { status: UserStatus.disabled },
    });

    await createAuditLog({
      workspaceId,
      actorId: userId,
      action: "user.disable",
      targetType: "user",
      targetId: targetUserId,
    });

    revalidatePath("/settings/users");
    return { success: true };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Failed to disable user",
    };
  }
}

export async function removeUser(
  targetUserId: string
): Promise<{ success: boolean } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.USERS_MANAGE);

    if (targetUserId === userId) {
      return { error: "Cannot remove yourself from workspace" };
    }

    await prisma.userWorkspace.delete({
      where: {
        userId_workspaceId: { userId: targetUserId, workspaceId },
      },
    });

    await createAuditLog({
      workspaceId,
      actorId: userId,
      action: "user.remove",
      targetType: "user",
      targetId: targetUserId,
    });

    revalidatePath("/settings/users");
    return { success: true };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Failed to remove user",
    };
  }
}
