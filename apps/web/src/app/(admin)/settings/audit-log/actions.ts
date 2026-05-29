"use server";

import { prisma } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { requirePermission, Permissions } from "@/lib/rbac";

const PER_PAGE = 25;

export interface AuditLogEntry {
  id: string;
  action: string;
  actorId: string | null;
  targetType: string | null;
  targetId: string | null;
  metadata: unknown;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface AuditLogResult {
  entries: AuditLogEntry[];
  total: number;
  page: number;
  totalPages: number;
}

export async function getAuditLogs(params?: {
  action?: string;
  from?: string;
  to?: string;
  page?: number;
}): Promise<AuditLogResult> {
  const { userId, workspaceId } = await getCurrentWorkspace();
  await requirePermission(userId, workspaceId, Permissions.SETTINGS_MANAGE);

  const page = params?.page || 1;
  const skip = (page - 1) * PER_PAGE;

  // Build where clause
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = { workspaceId };

  if (params?.action) {
    where.action = params.action;
  }

  if (params?.from || params?.to) {
    where.createdAt = {};
    if (params?.from) {
      where.createdAt.gte = new Date(params.from);
    }
    if (params?.to) {
      where.createdAt.lte = new Date(params.to + "T23:59:59.999Z");
    }
  }

  const [entries, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: PER_PAGE,
    }),
    prisma.auditLog.count({ where }),
  ]);

  return {
    entries: entries.map((entry) => ({
      id: entry.id,
      action: entry.action,
      actorId: entry.actorId,
      targetType: entry.targetType,
      targetId: entry.targetId,
      metadata: entry.metadata,
      ip: entry.ip,
      userAgent: entry.userAgent,
      createdAt: entry.createdAt.toISOString(),
    })),
    total,
    page,
    totalPages: Math.ceil(total / PER_PAGE),
  };
}

export async function getAuditLogActions(): Promise<string[]> {
  const { userId, workspaceId } = await getCurrentWorkspace();
  await requirePermission(userId, workspaceId, Permissions.SETTINGS_MANAGE);

  const results = await prisma.auditLog.findMany({
    where: { workspaceId },
    select: { action: true },
    distinct: ["action"],
    orderBy: { action: "asc" },
  });

  return results.map((r) => r.action);
}
