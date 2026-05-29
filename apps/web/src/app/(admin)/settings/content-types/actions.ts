"use server";

import { prisma } from "@aiu/db";
import type { ContentType } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { requirePermission, Permissions } from "@/lib/rbac";
import { revalidatePath } from "next/cache";
import { createAuditLog } from "@/lib/audit";

// Field definition type
export interface FieldDefinition {
  key: string;
  label: string;
  type:
    | "text"
    | "textarea"
    | "richtext"
    | "number"
    | "boolean"
    | "date"
    | "select"
    | "multiselect"
    | "media"
    | "media_multiple"
    | "url"
    | "email"
    | "color";
  required?: boolean;
  options?: string[]; // For select/multiselect
}

export async function getContentTypes(): Promise<ContentType[]> {
  const ctx = await getCurrentWorkspace();
  const contentTypes = await prisma.contentType.findMany({
    where: { workspaceId: ctx.workspaceId },
    orderBy: { createdAt: "desc" },
  });
  return contentTypes;
}

export async function getContentType(id: string): Promise<ContentType | null> {
  const ctx = await getCurrentWorkspace();
  const contentType = await prisma.contentType.findFirst({
    where: { id, workspaceId: ctx.workspaceId },
  });
  return contentType;
}

export async function createContentType(data: {
  name: string;
  slug: string;
  description?: string;
  fields: FieldDefinition[];
  icon?: string;
}): Promise<{ id: string } | { error: string }> {
  const ctx = await getCurrentWorkspace();
  await requirePermission(ctx.userId, ctx.workspaceId, Permissions.SETTINGS_MANAGE);

  const existing = await prisma.contentType.findFirst({
    where: { workspaceId: ctx.workspaceId, slug: data.slug },
  });
  if (existing) return { error: "A content type with this slug already exists" };

  const contentType = await prisma.contentType.create({
    data: {
      workspaceId: ctx.workspaceId,
      name: data.name,
      slug: data.slug,
      description: data.description || null,
      fields: data.fields as unknown as object,
      icon: data.icon || null,
    },
  });

  await createAuditLog({
    workspaceId: ctx.workspaceId,
    actorId: ctx.userId,
    action: "content_type.create",
    targetType: "content_type",
    targetId: contentType.id,
  });

  revalidatePath("/settings/content-types");
  return { id: contentType.id };
}

export async function updateContentType(
  id: string,
  data: {
    name?: string;
    slug?: string;
    description?: string;
    fields?: FieldDefinition[];
    icon?: string;
  }
): Promise<{ success: boolean } | { error: string }> {
  const ctx = await getCurrentWorkspace();
  await requirePermission(ctx.userId, ctx.workspaceId, Permissions.SETTINGS_MANAGE);

  const contentType = await prisma.contentType.findFirst({
    where: { id, workspaceId: ctx.workspaceId },
  });
  if (!contentType) return { error: "Content type not found" };

  // Check slug uniqueness if slug is changing
  if (data.slug && data.slug !== contentType.slug) {
    const existingSlug = await prisma.contentType.findFirst({
      where: { workspaceId: ctx.workspaceId, slug: data.slug, id: { not: id } },
    });
    if (existingSlug) return { error: "A content type with this slug already exists" };
  }

  await prisma.contentType.update({
    where: { id },
    data: {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.slug !== undefined && { slug: data.slug }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.fields !== undefined && { fields: data.fields as unknown as object }),
      ...(data.icon !== undefined && { icon: data.icon }),
    },
  });

  await createAuditLog({
    workspaceId: ctx.workspaceId,
    actorId: ctx.userId,
    action: "content_type.update",
    targetType: "content_type",
    targetId: id,
  });

  revalidatePath("/settings/content-types");
  return { success: true };
}

export async function deleteContentType(
  id: string
): Promise<{ success: boolean } | { error: string }> {
  const ctx = await getCurrentWorkspace();
  await requirePermission(ctx.userId, ctx.workspaceId, Permissions.SETTINGS_MANAGE);

  const contentType = await prisma.contentType.findFirst({
    where: { id, workspaceId: ctx.workspaceId },
  });
  if (!contentType) return { error: "Content type not found" };

  await prisma.contentType.delete({ where: { id } });

  await createAuditLog({
    workspaceId: ctx.workspaceId,
    actorId: ctx.userId,
    action: "content_type.delete",
    targetType: "content_type",
    targetId: id,
  });

  revalidatePath("/settings/content-types");
  return { success: true };
}
