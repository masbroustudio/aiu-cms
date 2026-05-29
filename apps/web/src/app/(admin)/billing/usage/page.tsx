import { prisma } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp } from "lucide-react";
import { UsageExportButton } from "./usage-export-button";

function formatCredits(n: bigint | string): string {
  const num = typeof n === "string" ? BigInt(n) : n;
  return num.toLocaleString();
}

export default async function UsagePage() {
  const ctx = await getCurrentWorkspace();

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  // Total credits used this month
  const monthlyResult = await prisma.aiRequest.aggregate({
    where: {
      workspaceId: ctx.workspaceId,
      status: "success",
      createdAt: { gte: monthStart },
    },
    _sum: { creditsCharged: true },
  });
  const monthlyCredits = monthlyResult._sum.creditsCharged ?? 0n;

  // By skill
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
    select: { id: true, name: true },
  });
  const skillMap = new Map(skills.map((s) => [s.id, s.name]));

  const bySkillData = bySkill.map((entry) => ({
    name: entry.skillId ? skillMap.get(entry.skillId) ?? "Unknown" : "Unknown",
    requests: entry._count,
    credits: (entry._sum.creditsCharged ?? 0n).toString(),
  }));

  // By model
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
    select: { id: true, displayName: true },
  });
  const modelMap = new Map(models.map((m) => [m.id, m.displayName]));

  const byModelData = byModel.map((entry) => ({
    name: modelMap.get(entry.modelId) ?? "Unknown",
    requests: entry._count,
    credits: (entry._sum.creditsCharged ?? 0n).toString(),
  }));

  // Daily breakdown (last 30 days)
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

  const dailyMap = new Map<string, { credits: bigint; requests: number }>();
  for (const req of dailyRaw) {
    const date = req.createdAt.toISOString().split("T")[0]!;
    const existing = dailyMap.get(date) || { credits: 0n, requests: 0 };
    existing.credits += req.creditsCharged;
    existing.requests += 1;
    dailyMap.set(date, existing);
  }

  const dailyData = Array.from(dailyMap.entries())
    .map(([date, data]) => ({
      date,
      credits: data.credits.toString(),
      requests: data.requests,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Usage Analytics</h1>
        <p className="mt-1 text-muted-foreground">
          Track your credit usage over the last 30 days.
        </p>
      </div>

      {/* Monthly total */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Credits Used This Month
          </CardTitle>
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold">
            {formatCredits(monthlyCredits)}
          </div>
        </CardContent>
      </Card>

      {/* By Skill */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Usage by Skill</CardTitle>
        </CardHeader>
        <CardContent>
          {bySkillData.length === 0 ? (
            <p className="text-sm text-muted-foreground">No usage data yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="pb-2 font-medium">Skill</th>
                    <th className="pb-2 font-medium">Requests</th>
                    <th className="pb-2 font-medium">Credits Used</th>
                  </tr>
                </thead>
                <tbody>
                  {bySkillData.map((row) => (
                    <tr key={row.name} className="border-b last:border-0">
                      <td className="py-2">{row.name}</td>
                      <td className="py-2">{row.requests}</td>
                      <td className="py-2">{formatCredits(row.credits)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* By Model */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Usage by Model</CardTitle>
        </CardHeader>
        <CardContent>
          {byModelData.length === 0 ? (
            <p className="text-sm text-muted-foreground">No usage data yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="pb-2 font-medium">Model</th>
                    <th className="pb-2 font-medium">Requests</th>
                    <th className="pb-2 font-medium">Credits Used</th>
                  </tr>
                </thead>
                <tbody>
                  {byModelData.map((row) => (
                    <tr key={row.name} className="border-b last:border-0">
                      <td className="py-2">{row.name}</td>
                      <td className="py-2">{row.requests}</td>
                      <td className="py-2">{formatCredits(row.credits)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Daily Breakdown */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Daily Breakdown (Last 30 Days)</CardTitle>
          <UsageExportButton dailyData={dailyData} />
        </CardHeader>
        <CardContent>
          {dailyData.length === 0 ? (
            <p className="text-sm text-muted-foreground">No usage data yet.</p>
          ) : (
            <div className="overflow-x-auto max-h-96 overflow-y-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="pb-2 font-medium">Date</th>
                    <th className="pb-2 font-medium">Requests</th>
                    <th className="pb-2 font-medium">Credits Used</th>
                  </tr>
                </thead>
                <tbody>
                  {dailyData.map((row) => (
                    <tr key={row.date} className="border-b last:border-0">
                      <td className="py-2">{row.date}</td>
                      <td className="py-2">{row.requests}</td>
                      <td className="py-2">{formatCredits(row.credits)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
