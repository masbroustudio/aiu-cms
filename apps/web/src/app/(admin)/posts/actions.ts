"use server";

import { prisma, PostStatus, PostType } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { requirePermission, Permissions } from "@/lib/rbac";
import { slugify } from "@/lib/slugify";
import { contentToHtml } from "@/lib/editor-utils";
import { sanitizeHtml } from "@/lib/sanitize-html";
import { revalidatePath } from "next/cache";
import { createAuditLog } from "@/lib/audit";
import { createPostSchema } from "@/lib/validations";

// Use a permissive type for JSON content from the client
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type JSONContent = any;

const MAX_AUTOSAVE_REVISIONS = 50;

async function generateUniqueSlug(
  title: string,
  workspaceId: string,
  type: PostType,
  excludeId?: string
): Promise<string> {
  const baseSlug = slugify(title);
  let slug = baseSlug;
  let counter = 1;

  while (true) {
    const existing = await prisma.post.findFirst({
      where: {
        workspaceId,
        type,
        slug,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
    });
    if (!existing) return slug;
    counter++;
    slug = `${baseSlug}-${counter}`;
  }
}

export async function createPost(data: {
  title: string;
  type: string;
  excerpt?: string;
  contentJson?: JSONContent;
  seo?: { metaTitle?: string; metaDescription?: string; ogImage?: string };
  featuredMediaId?: string;
  termIds?: string[];
  customFields?: Record<string, unknown>;
}): Promise<{ id: string } | { error: string }> {
  try {
    // Validate input
    const parsed = createPostSchema.safeParse(data);
    if (!parsed.success) {
      const firstError = parsed.error.errors[0];
      return { error: firstError?.message || "Validation failed" };
    }

    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.POST_CREATE);

    const postType = data.type === "page" ? PostType.page : PostType.post;
    const slug = await generateUniqueSlug(data.title, workspaceId, postType);

    // Merge custom fields into contentJson if provided
    const contentJson = data.customFields
      ? { ...(data.contentJson || {}), customFields: data.customFields }
      : data.contentJson;

    let post;
    try {
      post = await prisma.post.create({
        data: {
          workspaceId,
          authorId: userId,
          type: postType,
          title: data.title,
          slug,
          excerpt: data.excerpt || null,
          contentJson: contentJson || undefined,
          seo: data.seo || undefined,
          featuredMediaId: data.featuredMediaId || null,
          status: PostStatus.draft,
        },
      });
    } catch (err: unknown) {
      // Handle unique constraint violation (race condition on slug)
      if (
        err &&
        typeof err === "object" &&
        "code" in err &&
        err.code === "P2002"
      ) {
        const retrySlug = `${slug}-${Date.now().toString(36)}`;
        post = await prisma.post.create({
          data: {
            workspaceId,
            authorId: userId,
            type: postType,
            title: data.title,
            slug: retrySlug,
            excerpt: data.excerpt || null,
            contentJson: contentJson || undefined,
            seo: data.seo || undefined,
            featuredMediaId: data.featuredMediaId || null,
            status: PostStatus.draft,
          },
        });
      } else {
        throw err;
      }
    }

    // Create initial revision if there is content
    if (contentJson) {
      await prisma.revision.create({
        data: {
          postId: post.id,
          editorId: userId,
          contentJson: contentJson as object,
          note: "initial",
        },
      });
    }

    // Sync term assignments
    if (data.termIds && data.termIds.length > 0) {
      await prisma.postTerm.createMany({
        data: data.termIds.map((termId) => ({ postId: post.id, termId })),
        skipDuplicates: true,
      });
    }

    await createAuditLog({
      workspaceId,
      actorId: userId,
      action: "post.create",
      targetType: "post",
      targetId: post.id,
      metadata: { title: data.title, type: postType },
    });

    revalidatePath("/posts");
    return { id: post.id };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to create post" };
  }
}

export async function updatePost(
  id: string,
  data: {
    title?: string;
    slug?: string;
    excerpt?: string;
    contentJson?: JSONContent;
    contentHtml?: string;
    seo?: { metaTitle?: string; metaDescription?: string; ogImage?: string };
    featuredMediaId?: string | null;
    status?: PostStatus;
    termIds?: string[];
    customFields?: Record<string, unknown>;
  }
): Promise<{ success: boolean } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.POST_EDIT);

    const post = await prisma.post.findFirst({
      where: { id, workspaceId },
    });
    if (!post) return { error: "Post not found" };

    // If slug is provided, validate uniqueness
    let slug = data.slug;
    if (slug && slug !== post.slug) {
      const existing = await prisma.post.findFirst({
        where: { workspaceId, type: post.type, slug, id: { not: id } },
      });
      if (existing) {
        slug = await generateUniqueSlug(
          slug,
          workspaceId,
          post.type,
          id
        );
      }
    }

    // Merge custom fields into contentJson if provided
    const mergedContentJson = data.customFields && data.contentJson !== undefined
      ? { ...(data.contentJson || {}), customFields: data.customFields }
      : data.contentJson;

    await prisma.post.update({
      where: { id },
      data: {
        ...(data.title !== undefined && { title: data.title }),
        ...(slug !== undefined && { slug }),
        ...(data.excerpt !== undefined && { excerpt: data.excerpt }),
        ...(mergedContentJson !== undefined && { contentJson: mergedContentJson as object }),
        ...(data.contentHtml !== undefined && { contentHtml: data.contentHtml }),
        ...(data.seo !== undefined && { seo: data.seo as object }),
        ...(data.featuredMediaId !== undefined && {
          featuredMediaId: data.featuredMediaId,
        }),
        ...(data.status !== undefined && { status: data.status }),
      },
    });

    // Create revision if content changed
    if (mergedContentJson) {
      await prisma.revision.create({
        data: {
          postId: id,
          editorId: userId,
          contentJson: mergedContentJson as object,
          note: "manual",
        },
      });
    }

    // Sync term assignments if provided
    if (data.termIds !== undefined) {
      await prisma.postTerm.deleteMany({
        where: { postId: id, termId: { notIn: data.termIds } },
      });
      if (data.termIds.length > 0) {
        await prisma.postTerm.createMany({
          data: data.termIds.map((termId) => ({ postId: id, termId })),
          skipDuplicates: true,
        });
      }
    }

    await createAuditLog({
      workspaceId,
      actorId: userId,
      action: "post.update",
      targetType: "post",
      targetId: id,
      metadata: { title: data.title, status: data.status },
    });

    revalidatePath("/posts");
    revalidatePath(`/posts/${id}/edit`);
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to update post" };
  }
}

export async function autosavePost(
  id: string,
  data: {
    title?: string;
    contentJson?: JSONContent;
  }
): Promise<{ success: boolean } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.POST_EDIT);

    const post = await prisma.post.findFirst({
      where: { id, workspaceId },
    });
    if (!post) return { error: "Post not found" };

    await prisma.post.update({
      where: { id },
      data: {
        ...(data.title !== undefined && { title: data.title }),
        ...(data.contentJson !== undefined && { contentJson: data.contentJson as object }),
      },
    });

    if (data.contentJson) {
      await prisma.revision.create({
        data: {
          postId: id,
          editorId: userId,
          contentJson: data.contentJson as object,
          note: "autosave",
        },
      });

      // Prune old autosave revisions, keeping only the last N
      await pruneAutosaveRevisions(id);
    }

    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to autosave" };
  }
}

export async function publishPost(
  id: string
): Promise<{ success: boolean } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.POST_PUBLISH);

    const post = await prisma.post.findFirst({
      where: { id, workspaceId },
    });
    if (!post) return { error: "Post not found" };

    const contentHtml = post.contentJson
      ? sanitizeHtml(contentToHtml(post.contentJson as JSONContent))
      : null;

    await prisma.post.update({
      where: { id },
      data: {
        status: PostStatus.published,
        publishedAt: new Date(),
        contentHtml,
      },
    });

    await createAuditLog({
      workspaceId,
      actorId: userId,
      action: "post.publish",
      targetType: "post",
      targetId: id,
      metadata: { title: post.title },
    });

    revalidatePath("/posts");
    revalidatePath(`/posts/${id}/edit`);
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to publish post" };
  }
}

export async function schedulePost(
  id: string,
  scheduledFor: string
): Promise<{ success: boolean } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.POST_PUBLISH);

    const post = await prisma.post.findFirst({
      where: { id, workspaceId },
    });
    if (!post) return { error: "Post not found" };

    await prisma.post.update({
      where: { id },
      data: {
        status: PostStatus.scheduled,
        scheduledFor: new Date(scheduledFor),
      },
    });

    await createAuditLog({
      workspaceId,
      actorId: userId,
      action: "post.schedule",
      targetType: "post",
      targetId: id,
      metadata: { title: post.title, scheduledFor },
    });

    revalidatePath("/posts");
    revalidatePath(`/posts/${id}/edit`);
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to schedule post" };
  }
}

export async function trashPost(
  id: string
): Promise<{ success: boolean } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.POST_DELETE);

    const post = await prisma.post.findFirst({
      where: { id, workspaceId },
    });
    if (!post) return { error: "Post not found" };

    await prisma.post.update({
      where: { id },
      data: {
        status: PostStatus.trash,
        deletedAt: new Date(),
      },
    });

    await createAuditLog({
      workspaceId,
      actorId: userId,
      action: "post.trash",
      targetType: "post",
      targetId: id,
      metadata: { title: post.title },
    });

    revalidatePath("/posts");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to trash post" };
  }
}

export async function restorePost(
  id: string
): Promise<{ success: boolean } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.POST_EDIT);

    const post = await prisma.post.findFirst({
      where: { id, workspaceId },
    });
    if (!post) return { error: "Post not found" };

    await prisma.post.update({
      where: { id },
      data: {
        status: PostStatus.draft,
        deletedAt: null,
      },
    });

    await createAuditLog({
      workspaceId,
      actorId: userId,
      action: "post.restore",
      targetType: "post",
      targetId: id,
      metadata: { title: post.title },
    });

    revalidatePath("/posts");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to restore post" };
  }
}

export async function deletePost(
  id: string
): Promise<{ success: boolean } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.POST_DELETE);

    const post = await prisma.post.findFirst({
      where: { id, workspaceId, status: PostStatus.trash },
    });
    if (!post) return { error: "Post not found or not in trash" };

    await prisma.post.delete({ where: { id } });

    await createAuditLog({
      workspaceId,
      actorId: userId,
      action: "post.delete",
      targetType: "post",
      targetId: id,
      metadata: { title: post.title },
    });

    revalidatePath("/posts");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to delete post" };
  }
}

export async function restoreRevision(
  postId: string,
  revisionId: string
): Promise<{ success: boolean } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.POST_EDIT);

    const post = await prisma.post.findFirst({
      where: { id: postId, workspaceId },
    });
    if (!post) return { error: "Post not found" };

    const revision = await prisma.revision.findFirst({
      where: { id: revisionId, postId },
    });
    if (!revision) return { error: "Revision not found" };

    await prisma.post.update({
      where: { id: postId },
      data: {
        contentJson: revision.contentJson as object,
      },
    });

    await prisma.revision.create({
      data: {
        postId,
        editorId: userId,
        contentJson: revision.contentJson as object,
        note: "restore",
      },
    });

    revalidatePath("/posts");
    revalidatePath(`/posts/${postId}/edit`);
    revalidatePath(`/posts/${postId}/revisions`);
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to restore revision" };
  }
}

/**
 * Prune old autosave revisions for a post, keeping only the last MAX_AUTOSAVE_REVISIONS.
 * Manual and restore revisions are never deleted.
 */
async function pruneAutosaveRevisions(postId: string): Promise<void> {
  const autosaveRevisions = await prisma.revision.findMany({
    where: { postId, note: "autosave" },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });

  if (autosaveRevisions.length > MAX_AUTOSAVE_REVISIONS) {
    const toDelete = autosaveRevisions
      .slice(MAX_AUTOSAVE_REVISIONS)
      .map((r) => r.id);

    await prisma.revision.deleteMany({
      where: { id: { in: toDelete } },
    });
  }
}
