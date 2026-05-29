"use server";

import { prisma } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { requirePermission, Permissions } from "@/lib/rbac";
import { slugify } from "@/lib/slugify";
import { revalidatePath } from "next/cache";
import { createAuditLog } from "@/lib/audit";

export async function ensureDefaultTaxonomies() {
  const { userId, workspaceId } = await getCurrentWorkspace();
  await requirePermission(userId, workspaceId, Permissions.POST_EDIT);

  const existing = await prisma.taxonomy.findMany({
    where: { workspaceId },
  });

  const slugs = existing.map((t) => t.slug);

  if (!slugs.includes("category")) {
    await prisma.taxonomy.create({
      data: {
        workspaceId,
        name: "Category",
        slug: "category",
        hierarchical: true,
      },
    });
  }

  if (!slugs.includes("tag")) {
    await prisma.taxonomy.create({
      data: {
        workspaceId,
        name: "Tag",
        slug: "tag",
        hierarchical: false,
      },
    });
  }
}

export async function createTerm(data: {
  taxonomySlug: string;
  name: string;
  parentId?: string;
}): Promise<{ id: string } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.POST_EDIT);

    const taxonomy = await prisma.taxonomy.findUnique({
      where: { workspaceId_slug: { workspaceId, slug: data.taxonomySlug } },
    });
    if (!taxonomy) return { error: "Taxonomy not found" };

    const slug = slugify(data.name);

    const term = await prisma.term.create({
      data: {
        taxonomyId: taxonomy.id,
        name: data.name,
        slug,
        parentId: data.parentId || null,
      },
    });

    await createAuditLog({
      workspaceId,
      actorId: userId,
      action: "term.create",
      targetType: "term",
      targetId: term.id,
      metadata: { name: data.name, taxonomySlug: data.taxonomySlug },
    });

    revalidatePath("/taxonomies");
    return { id: term.id };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to create term" };
  }
}

export async function updateTerm(
  id: string,
  data: { name?: string; slug?: string; parentId?: string | null }
): Promise<{ success: boolean } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.POST_EDIT);

    const term = await prisma.term.findFirst({
      where: { id },
      include: { taxonomy: true },
    });
    if (!term || term.taxonomy.workspaceId !== workspaceId) {
      return { error: "Term not found" };
    }

    await prisma.term.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.slug !== undefined && { slug: data.slug }),
        ...(data.parentId !== undefined && { parentId: data.parentId }),
      },
    });

    await createAuditLog({
      workspaceId,
      actorId: userId,
      action: "term.update",
      targetType: "term",
      targetId: id,
      metadata: { name: data.name, slug: data.slug },
    });

    revalidatePath("/taxonomies");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to update term" };
  }
}

export async function deleteTerm(
  id: string
): Promise<{ success: boolean } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.POST_DELETE);

    const term = await prisma.term.findFirst({
      where: { id },
      include: { taxonomy: true },
    });
    if (!term || term.taxonomy.workspaceId !== workspaceId) {
      return { error: "Term not found" };
    }

    // Delete PostTerm associations first
    await prisma.postTerm.deleteMany({ where: { termId: id } });

    // Delete the term
    await prisma.term.delete({ where: { id } });

    await createAuditLog({
      workspaceId,
      actorId: userId,
      action: "term.delete",
      targetType: "term",
      targetId: id,
      metadata: { name: term.name },
    });

    revalidatePath("/taxonomies");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to delete term" };
  }
}

export async function getTerms(taxonomySlug: string) {
  const { userId, workspaceId } = await getCurrentWorkspace();
  await requirePermission(userId, workspaceId, Permissions.POST_EDIT);

  const taxonomy = await prisma.taxonomy.findUnique({
    where: { workspaceId_slug: { workspaceId, slug: taxonomySlug } },
  });
  if (!taxonomy) return [];

  const terms = await prisma.term.findMany({
    where: { taxonomyId: taxonomy.id },
    orderBy: { name: "asc" },
  });

  return terms;
}
