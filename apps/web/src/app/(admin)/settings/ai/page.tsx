import { prisma } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { hasPermission } from "@/lib/rbac";
import { redirect } from "next/navigation";
import { AiSettingsClient } from "./ai-settings-client";

export default async function AiSettingsPage() {
  const ctx = await getCurrentWorkspace();

  // Check permission for settings management
  if (!hasPermission(ctx.permissions, "settings:manage") && !hasPermission(ctx.permissions, "*")) {
    redirect("/");
  }

  const providers = await prisma.aiProvider.findMany({
    include: {
      models: {
        orderBy: { displayName: "asc" },
      },
    },
    orderBy: { displayName: "asc" },
  });

  const skills = await prisma.skill.findMany({
    include: {
      defaultModel: {
        select: { id: true, displayName: true },
      },
    },
    orderBy: { name: "asc" },
  });

  const models = providers.flatMap((p) =>
    p.models.map((m) => ({
      id: m.id,
      displayName: m.displayName,
      providerName: p.displayName,
    }))
  );

  // Usage stats scoped to the current workspace
  const totalRequests = await prisma.aiRequest.count({
    where: { status: "success", workspaceId: ctx.workspaceId },
  });

  const totalCreditsResult = await prisma.aiRequest.aggregate({
    where: { status: "success", workspaceId: ctx.workspaceId },
    _sum: { creditsCharged: true },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">AI Settings</h1>
        <p className="mt-2 text-muted-foreground">
          Manage AI providers, models, and skills configuration.
        </p>
      </div>

      <AiSettingsClient
        providers={providers.map((p) => ({
          id: p.id,
          key: p.key,
          displayName: p.displayName,
          baseUrl: p.baseUrl,
          enabled: p.enabled,
          models: p.models.map((m) => ({
            id: m.id,
            modelName: m.modelName,
            displayName: m.displayName,
            contextWindow: m.contextWindow,
            creditMultiplier: Number(m.creditMultiplier),
            enabled: m.enabled,
          })),
        }))}
        skills={skills.map((s) => ({
          id: s.id,
          key: s.key,
          name: s.name,
          description: s.description,
          enabled: s.enabled,
          defaultModelId: s.defaultModelId,
          defaultModelName: s.defaultModel?.displayName ?? null,
        }))}
        allModels={models}
        usageStats={{
          totalRequests,
          totalCredits: totalCreditsResult._sum.creditsCharged?.toString() ?? "0",
        }}
      />
    </div>
  );
}
