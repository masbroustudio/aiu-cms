"use server";

import { prisma } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { requirePermission, Permissions } from "@/lib/rbac";
import { revalidatePath } from "next/cache";
import { createAuditLog } from "@/lib/audit";

export async function getMenus() {
  const { userId, workspaceId } = await getCurrentWorkspace();
  await requirePermission(userId, workspaceId, Permissions.SETTINGS_MANAGE);

  const menus = await prisma.menu.findMany({
    where: { workspaceId },
    include: {
      items: {
        orderBy: { position: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return menus;
}

export async function createMenu(data: {
  name: string;
  location?: string;
}): Promise<{ id: string } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.SETTINGS_MANAGE);

    const menu = await prisma.menu.create({
      data: {
        workspaceId,
        name: data.name,
        location: data.location || null,
      },
    });

    await createAuditLog({
      workspaceId,
      actorId: userId,
      action: "menu.create",
      targetType: "menu",
      targetId: menu.id,
      metadata: { name: data.name },
    });

    revalidatePath("/menus");
    return { id: menu.id };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to create menu" };
  }
}

export async function deleteMenu(
  id: string
): Promise<{ success: boolean } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.SETTINGS_MANAGE);

    const menu = await prisma.menu.findFirst({
      where: { id, workspaceId },
    });
    if (!menu) return { error: "Menu not found" };

    await prisma.menu.delete({ where: { id } });

    await createAuditLog({
      workspaceId,
      actorId: userId,
      action: "menu.delete",
      targetType: "menu",
      targetId: id,
      metadata: { name: menu.name },
    });

    revalidatePath("/menus");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to delete menu" };
  }
}

export async function addMenuItem(
  menuId: string,
  data: {
    label: string;
    linkType: string;
    linkRef: string;
    parentId?: string;
  }
): Promise<{ id: string } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.SETTINGS_MANAGE);

    const menu = await prisma.menu.findFirst({
      where: { id: menuId, workspaceId },
    });
    if (!menu) return { error: "Menu not found" };

    // Get next position
    const lastItem = await prisma.menuItem.findFirst({
      where: { menuId },
      orderBy: { position: "desc" },
    });
    const position = (lastItem?.position ?? -1) + 1;

    const item = await prisma.menuItem.create({
      data: {
        menuId,
        label: data.label,
        linkType: data.linkType,
        linkRef: data.linkRef,
        parentId: data.parentId || null,
        position,
      },
    });

    revalidatePath("/menus");
    return { id: item.id };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to add menu item" };
  }
}

export async function updateMenuItem(
  id: string,
  data: { label?: string; linkType?: string; linkRef?: string }
): Promise<{ success: boolean } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.SETTINGS_MANAGE);

    const item = await prisma.menuItem.findFirst({
      where: { id },
      include: { menu: true },
    });
    if (!item || item.menu.workspaceId !== workspaceId) {
      return { error: "Menu item not found" };
    }

    await prisma.menuItem.update({
      where: { id },
      data: {
        ...(data.label !== undefined && { label: data.label }),
        ...(data.linkType !== undefined && { linkType: data.linkType }),
        ...(data.linkRef !== undefined && { linkRef: data.linkRef }),
      },
    });

    revalidatePath("/menus");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to update menu item" };
  }
}

export async function deleteMenuItem(
  id: string
): Promise<{ success: boolean } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.SETTINGS_MANAGE);

    const item = await prisma.menuItem.findFirst({
      where: { id },
      include: { menu: true },
    });
    if (!item || item.menu.workspaceId !== workspaceId) {
      return { error: "Menu item not found" };
    }

    // Reparent children to null
    await prisma.menuItem.updateMany({
      where: { parentId: id },
      data: { parentId: null },
    });

    await prisma.menuItem.delete({ where: { id } });

    revalidatePath("/menus");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to delete menu item" };
  }
}

export async function reorderMenuItems(
  menuId: string,
  items: { id: string; position: number; parentId: string | null }[]
): Promise<{ success: boolean } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.SETTINGS_MANAGE);

    const menu = await prisma.menu.findFirst({
      where: { id: menuId, workspaceId },
    });
    if (!menu) return { error: "Menu not found" };

    await prisma.$transaction(
      items.map((item) =>
        prisma.menuItem.update({
          where: { id: item.id },
          data: { position: item.position, parentId: item.parentId },
        })
      )
    );

    revalidatePath("/menus");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to reorder items" };
  }
}
