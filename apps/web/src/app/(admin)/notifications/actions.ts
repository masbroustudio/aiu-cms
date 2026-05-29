"use server";

import { prisma } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { revalidatePath } from "next/cache";

export interface NotificationItem {
  id: string;
  workspaceId: string;
  userId: string;
  type: string;
  title: string;
  body: string | null;
  read: boolean;
  metadata: unknown;
  createdAt: Date;
}

export interface NotificationsResult {
  notifications: NotificationItem[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
}

export async function getNotifications(page: number = 1, perPage: number = 20): Promise<NotificationsResult> {
  const { userId, workspaceId } = await getCurrentWorkspace();

  const [notifications, total] = await Promise.all([
    prisma.notification.findMany({
      where: { workspaceId, userId },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * perPage,
      take: perPage,
    }),
    prisma.notification.count({
      where: { workspaceId, userId },
    }),
  ]);

  return {
    notifications: notifications as NotificationItem[],
    total,
    page,
    perPage,
    totalPages: Math.ceil(total / perPage),
  };
}

export async function getUnreadCount() {
  const { userId, workspaceId } = await getCurrentWorkspace();

  return prisma.notification.count({
    where: { workspaceId, userId, read: false },
  });
}

export async function markAsRead(id: string) {
  const { userId, workspaceId } = await getCurrentWorkspace();

  await prisma.notification.updateMany({
    where: { id, workspaceId, userId },
    data: { read: true },
  });

  revalidatePath("/notifications");
}

export async function markAllAsRead() {
  const { userId, workspaceId } = await getCurrentWorkspace();

  await prisma.notification.updateMany({
    where: { workspaceId, userId, read: false },
    data: { read: true },
  });

  revalidatePath("/notifications");
}
