"use server";

import { prisma } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { hasPermission, Permissions } from "@/lib/rbac";
import { revalidatePath } from "next/cache";
import { createAuditLog } from "@/lib/audit";

async function requireAiSettings() {
  const ctx = await getCurrentWorkspace();
  if (!hasPermission(ctx.permissions, Permissions.SETTINGS_MANAGE)) {
    throw new Error("Unauthorized: settings:manage permission required");
  }
  return ctx;
}

export async function toggleProvider(
  providerId: string,
  enabled: boolean
): Promise<{ success: boolean } | { error: string }> {
  try {
    const ctx = await requireAiSettings();

    await prisma.aiProvider.update({
      where: { id: providerId },
      data: { enabled },
    });

    await createAuditLog({
      workspaceId: ctx.workspaceId,
      actorId: ctx.userId,
      action: enabled ? "ai.provider.enable" : "ai.provider.disable",
      targetType: "aiProvider",
      targetId: providerId,
    });

    revalidatePath("/settings/ai");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to toggle provider" };
  }
}

export async function toggleModel(
  modelId: string,
  enabled: boolean
): Promise<{ success: boolean } | { error: string }> {
  try {
    const ctx = await requireAiSettings();

    await prisma.aiModel.update({
      where: { id: modelId },
      data: { enabled },
    });

    await createAuditLog({
      workspaceId: ctx.workspaceId,
      actorId: ctx.userId,
      action: enabled ? "ai.model.enable" : "ai.model.disable",
      targetType: "aiModel",
      targetId: modelId,
    });

    revalidatePath("/settings/ai");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to toggle model" };
  }
}

export async function updateModelMultiplier(
  modelId: string,
  multiplier: number
): Promise<{ success: boolean } | { error: string }> {
  try {
    await requireAiSettings();

    if (multiplier <= 0 || multiplier > 100) {
      return { error: "Multiplier must be between 0 and 100" };
    }

    await prisma.aiModel.update({
      where: { id: modelId },
      data: { creditMultiplier: multiplier },
    });

    revalidatePath("/settings/ai");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to update multiplier" };
  }
}

export async function setSkillDefaultModel(
  skillId: string,
  modelId: string | null
): Promise<{ success: boolean } | { error: string }> {
  try {
    await requireAiSettings();

    await prisma.skill.update({
      where: { id: skillId },
      data: { defaultModelId: modelId },
    });

    revalidatePath("/settings/ai");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to set default model" };
  }
}

export async function smokeTestProvider(
  providerKey: string
): Promise<{ success: boolean; latencyMs: number } | { error: string }> {
  try {
    await requireAiSettings();

    const { createProviderModel } = await import("@aiu/ai");
    const { streamText } = await import("ai");

    const start = Date.now();
    const model = createProviderModel(providerKey as "gemini" | "groq" | "cerebras" | "sumopod", "");

    const result = streamText({
      model,
      prompt: "Say hello in one word.",
      maxTokens: 10,
    });

    // Wait for the text to verify it works
    await result.text;
    const latencyMs = Date.now() - start;

    return { success: true, latencyMs };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Smoke test failed" };
  }
}
