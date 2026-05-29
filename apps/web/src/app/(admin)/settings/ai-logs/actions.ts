"use server";

import { prisma } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { requirePermission, Permissions } from "@/lib/rbac";

const PER_PAGE = 25;

export interface AiLogEntry {
  id: string;
  skillName: string | null;
  modelName: string | null;
  promptTokens: number;
  completionTokens: number;
  creditsCharged: string;
  latencyMs: number;
  status: string;
  createdAt: string;
}

export interface AiLogResult {
  entries: AiLogEntry[];
  total: number;
  page: number;
  totalPages: number;
}

export async function getAiRequestLogs(params?: {
  skillId?: string;
  modelId?: string;
  status?: string;
  from?: string;
  to?: string;
  page?: number;
}): Promise<AiLogResult> {
  const { userId, workspaceId } = await getCurrentWorkspace();
  await requirePermission(userId, workspaceId, Permissions.SETTINGS_MANAGE);

  const page = params?.page || 1;
  const skip = (page - 1) * PER_PAGE;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = { workspaceId };

  if (params?.skillId) {
    where.skillId = params.skillId;
  }

  if (params?.modelId) {
    where.modelId = params.modelId;
  }

  if (params?.status) {
    where.status = params.status;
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
    prisma.aiRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: PER_PAGE,
      include: {
        skill: { select: { name: true } },
        model: { select: { displayName: true } },
      },
    }),
    prisma.aiRequest.count({ where }),
  ]);

  return {
    entries: entries.map((entry) => ({
      id: entry.id,
      skillName: entry.skill?.name ?? null,
      modelName: entry.model?.displayName ?? null,
      promptTokens: entry.promptTokens,
      completionTokens: entry.completionTokens,
      creditsCharged: entry.creditsCharged.toString(),
      latencyMs: entry.latencyMs,
      status: entry.status,
      createdAt: entry.createdAt.toISOString(),
    })),
    total,
    page,
    totalPages: Math.ceil(total / PER_PAGE),
  };
}

export async function getAiLogFilters(): Promise<{
  skills: { id: string; name: string }[];
  models: { id: string; displayName: string }[];
}> {
  const { userId, workspaceId } = await getCurrentWorkspace();
  await requirePermission(userId, workspaceId, Permissions.SETTINGS_MANAGE);

  const [skills, models] = await Promise.all([
    prisma.skill.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.aiModel.findMany({
      select: { id: true, displayName: true },
      orderBy: { displayName: "asc" },
    }),
  ]);

  return { skills, models };
}
