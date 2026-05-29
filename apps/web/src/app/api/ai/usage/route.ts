import { NextResponse } from "next/server";
import { getCurrentWorkspace } from "@/lib/workspace";
import { prisma } from "@aiu/db";

export async function GET() {
  try {
    const ctx = await getCurrentWorkspace();

    // Get total credits consumed
    const totalResult = await prisma.aiRequest.aggregate({
      where: { workspaceId: ctx.workspaceId, status: "success" },
      _sum: { creditsCharged: true },
    });

    const totalCredits = totalResult._sum.creditsCharged?.toString() ?? "0";

    // Breakdown by skill
    const bySkill = await prisma.aiRequest.groupBy({
      by: ["skillId"],
      where: { workspaceId: ctx.workspaceId, status: "success" },
      _sum: { creditsCharged: true },
      _count: true,
    });

    // Get skill names for the breakdown
    const skillIds = bySkill
      .map((s) => s.skillId)
      .filter((id): id is string => id !== null);
    const skills = await prisma.skill.findMany({
      where: { id: { in: skillIds } },
      select: { id: true, name: true, key: true },
    });
    const skillMap = new Map(skills.map((s) => [s.id, s]));

    const bySkillFormatted = bySkill.map((entry) => ({
      skillId: entry.skillId,
      skillName: entry.skillId ? skillMap.get(entry.skillId)?.name ?? "Unknown" : "Unknown",
      skillKey: entry.skillId ? skillMap.get(entry.skillId)?.key ?? "unknown" : "unknown",
      totalCredits: entry._sum.creditsCharged?.toString() ?? "0",
      requestCount: entry._count,
    }));

    // Breakdown by model
    const byModel = await prisma.aiRequest.groupBy({
      by: ["modelId"],
      where: { workspaceId: ctx.workspaceId, status: "success" },
      _sum: { creditsCharged: true },
      _count: true,
    });

    const modelIds = byModel.map((m) => m.modelId);
    const models = await prisma.aiModel.findMany({
      where: { id: { in: modelIds } },
      select: { id: true, displayName: true, modelName: true },
    });
    const modelMap = new Map(models.map((m) => [m.id, m]));

    const byModelFormatted = byModel.map((entry) => ({
      modelId: entry.modelId,
      modelName: modelMap.get(entry.modelId)?.displayName ?? "Unknown",
      totalCredits: entry._sum.creditsCharged?.toString() ?? "0",
      requestCount: entry._count,
    }));

    return NextResponse.json({
      totalCredits,
      bySkill: bySkillFormatted,
      byModel: byModelFormatted,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Internal server error";
    const status = message.includes("Not authenticated") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
