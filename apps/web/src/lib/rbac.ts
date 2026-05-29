import { prisma } from "@aiu/db";

// Permission constants
export const Permissions = {
  POST_CREATE: "post:create",
  POST_EDIT: "post:edit",
  POST_DELETE: "post:delete",
  POST_PUBLISH: "post:publish",
  MEDIA_UPLOAD: "media:upload",
  MEDIA_DELETE: "media:delete",
  BILLING_VIEW: "billing:view",
  BILLING_TOPUP: "billing:topup",
  AI_USE: "ai:use",
  SETTINGS_MANAGE: "settings:manage",
  USERS_MANAGE: "users:manage",
  ROLES_MANAGE: "roles:manage",
  WORKSPACE_MANAGE: "workspace:manage",
  ALL: "*",
} as const;

export async function getUserPermissions(
  userId: string,
  workspaceId: string
): Promise<string[]> {
  const userWorkspace = await prisma.userWorkspace.findUnique({
    where: {
      userId_workspaceId: { userId, workspaceId },
    },
    include: { role: true },
  });

  if (!userWorkspace) return [];

  const permissions = userWorkspace.role.permissions;
  if (Array.isArray(permissions)) {
    return permissions as string[];
  }
  return [];
}

export function hasPermission(
  permissions: string[],
  required: string
): boolean {
  if (permissions.includes("*") || permissions.includes(required)) {
    return true;
  }
  // Support domain wildcards like "post:*" matching "post:create"
  for (const perm of permissions) {
    if (perm.endsWith(":*") && required.startsWith(perm.slice(0, -1))) {
      return true;
    }
  }
  return false;
}

export async function requirePermission(
  userId: string,
  workspaceId: string,
  permission: string
): Promise<void> {
  const permissions = await getUserPermissions(userId, workspaceId);
  if (!hasPermission(permissions, permission)) {
    throw new Error("Unauthorized: insufficient permissions");
  }
}
