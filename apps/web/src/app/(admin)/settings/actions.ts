"use server";

import { prisma } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { requirePermission, Permissions } from "@/lib/rbac";
import { revalidatePath } from "next/cache";

export async function getSettings(): Promise<Record<string, unknown>> {
  const { workspaceId } = await getCurrentWorkspace();

  const settings = await prisma.setting.findMany({
    where: { workspaceId },
  });

  const result: Record<string, unknown> = {};
  for (const setting of settings) {
    result[setting.key] = setting.value;
  }
  return result;
}

const ALLOWED_SETTING_KEYS = new Set([
  "site_name",
  "tagline",
  "description",
  "brand_voice",
  "glossary",
  "default_ai_model",
  "posts_per_page",
]);

export async function saveSetting(
  key: string,
  value: unknown
): Promise<{ success: boolean } | { error: string }> {
  try {
    if (!ALLOWED_SETTING_KEYS.has(key)) {
      return { error: `Invalid setting key: ${key}` };
    }

    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.SETTINGS_MANAGE);

    await prisma.setting.upsert({
      where: {
        workspaceId_key: { workspaceId, key },
      },
      update: {
        value: value as object,
      },
      create: {
        workspaceId,
        key,
        value: value as object,
      },
    });

    revalidatePath("/settings");
    return { success: true };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Failed to save setting",
    };
  }
}
