import { NextResponse } from "next/server";
import { getCurrentWorkspace } from "@/lib/workspace";
import { prisma } from "@aiu/db";

export async function GET() {
  try {
    const ctx = await getCurrentWorkspace();

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Get total credits consumed
    const totalResult = await prisma.aiRequest.aggregate({
      where: {
        workspaceId: ctx.workspaceId,
        status: "success",
        createdAt: { gte: thirtyDaysAgo },
      },
      _sum: { creditsCharged: true },
    });

    const totalCredits = totalResult._sum.creditsCharged?.toString() ?? "0";

    // Breakdown by skill
    const bySkill = await prisma.aiRequest.groupBy({
      by: ["skillId"],
      where: {
        workspaceId: ctx.workspaceId,
        status: "success",
        createdAt: { gte: thirtyDaysAgo },
      },
      _sum: { creditsCharged: true },
      _count: true,
    });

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
      skillName: entry.skillId
        ? skillMap.get(entry.skillId)?.name ?? "Unknown"
        : "Unknown",
      skillKey: entry.skillId
        ? skillMap.get(entry.skillId)?.key ?? "unknown"
        : "unknown",
      totalCredits: entry._sum.creditsCharged?.toString() ?? "0",
      requestCount: entry._count,
    }));

    // Breakdown by model
    const byModel = await prisma.aiRequest.groupBy({
      by: ["modelId"],
      where: {
        workspaceId: ctx.workspaceId,
        status: "success",
        createdAt: { gte: thirtyDaysAgo },
      },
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

    // Daily breakdown using raw query for date grouping
    const dailyRaw = await prisma.aiRequest.findMany({
      where: {
        workspaceId: ctx.workspaceId,
        status: "success",
        createdAt: { gte: thirtyDaysAgo },
      },
      select: {
        creditsCharged: true,
        createdAt: true,
      },
    });

    // Group by date in application code
    const dailyMap = new Map<string, { credits: bigint; requests: number }>();
    for (const req of dailyRaw) {
      const date = req.createdAt.toISOString().split("T")[0]!;
      const existing = dailyMap.get(date) || { credits: 0n, requests: 0 };
      existing.credits += req.creditsCharged;
      existing.requests += 1;
      dailyMap.set(date, existing);
    }

    const daily = Array.from(dailyMap.entries())
      .map(([date, data]) => ({
        date,
        credits: data.credits.toString(),
        requests: data.requests,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return NextResponse.json({
      totalCredits,
      bySkill: bySkillFormatted,
      byModel: byModelFormatted,
      daily,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Internal server error";
    const status = message.includes("Not authenticated") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
