"use server";

import { prisma } from "@aiu/db";
import logger from "@/lib/logger";

export interface CreateAuditLogParams {
  workspaceId: string;
  actorId: string;
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
}

/**
 * Creates an audit log entry. This is a fire-and-forget helper;
 * errors are logged but never thrown to avoid disrupting the calling action.
 */
export async function createAuditLog(params: CreateAuditLogParams): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        workspaceId: params.workspaceId,
        actorId: params.actorId,
        action: params.action,
        targetType: params.targetType ?? null,
        targetId: params.targetId ?? null,
        metadata: params.metadata ? (params.metadata as object) : undefined,
        ip: params.ip ?? null,
        userAgent: params.userAgent ?? null,
      },
    });
  } catch (error) {
    logger.error({ err: error, action: params.action }, "[audit] Failed to create audit log entry");
  }
}
