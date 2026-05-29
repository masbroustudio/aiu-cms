"use server";

import { prisma, CommentStatus } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { requirePermission, Permissions } from "@/lib/rbac";
import { revalidatePath } from "next/cache";
import { createAuditLog } from "@/lib/audit";

const COMMENTS_PER_PAGE = 20;

export async function getComments(params?: { status?: string; page?: number }) {
  const { userId, workspaceId } = await getCurrentWorkspace();
  await requirePermission(userId, workspaceId, Permissions.POST_EDIT);

  const page = params?.page || 1;
  const statusFilter = params?.status as CommentStatus | undefined;

  const where = {
    post: { workspaceId },
    ...(statusFilter ? { status: statusFilter } : {}),
  };

  const [comments, total] = await Promise.all([
    prisma.comment.findMany({
      where,
      include: {
        post: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * COMMENTS_PER_PAGE,
      take: COMMENTS_PER_PAGE,
    }),
    prisma.comment.count({ where }),
  ]);

  return {
    comments: comments.map((c) => ({
      id: c.id,
      body: c.body,
      authorName: c.authorName,
      authorEmail: c.authorEmail,
      status: c.status,
      createdAt: c.createdAt.toISOString(),
      postId: c.post.id,
      postTitle: c.post.title,
    })),
    total,
    page,
    totalPages: Math.ceil(total / COMMENTS_PER_PAGE),
  };
}

export async function getCommentCounts() {
  const { userId, workspaceId } = await getCurrentWorkspace();
  await requirePermission(userId, workspaceId, Permissions.POST_EDIT);

  const baseWhere = { post: { workspaceId } };

  const [all, pending, approved, spam, trash] = await Promise.all([
    prisma.comment.count({ where: baseWhere }),
    prisma.comment.count({ where: { ...baseWhere, status: CommentStatus.pending } }),
    prisma.comment.count({ where: { ...baseWhere, status: CommentStatus.approved } }),
    prisma.comment.count({ where: { ...baseWhere, status: CommentStatus.spam } }),
    prisma.comment.count({ where: { ...baseWhere, status: CommentStatus.trash } }),
  ]);

  return { all, pending, approved, spam, trash };
}

export async function updateCommentStatus(
  id: string,
  status: "approved" | "spam" | "trash"
): Promise<{ success: boolean } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.POST_EDIT);

    const comment = await prisma.comment.findFirst({
      where: { id },
      include: { post: { select: { workspaceId: true } } },
    });
    if (!comment || comment.post.workspaceId !== workspaceId) {
      return { error: "Comment not found" };
    }

    await prisma.comment.update({
      where: { id },
      data: { status: status as CommentStatus },
    });

    await createAuditLog({
      workspaceId,
      actorId: userId,
      action: `comment.${status}`,
      targetType: "comment",
      targetId: id,
      metadata: { previousStatus: comment.status },
    });

    revalidatePath("/comments");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to update comment" };
  }
}

export async function deleteComment(
  id: string
): Promise<{ success: boolean } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.POST_DELETE);

    const comment = await prisma.comment.findFirst({
      where: { id },
      include: { post: { select: { workspaceId: true } } },
    });
    if (!comment || comment.post.workspaceId !== workspaceId) {
      return { error: "Comment not found" };
    }

    await prisma.comment.delete({ where: { id } });

    revalidatePath("/comments");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to delete comment" };
  }
}

export async function bulkUpdateComments(
  ids: string[],
  status: string
): Promise<{ success: boolean } | { error: string }> {
  try {
    const { userId, workspaceId } = await getCurrentWorkspace();
    await requirePermission(userId, workspaceId, Permissions.POST_EDIT);

    // Verify all comments belong to this workspace
    const comments = await prisma.comment.findMany({
      where: { id: { in: ids } },
      include: { post: { select: { workspaceId: true } } },
    });

    const validIds = comments
      .filter((c) => c.post.workspaceId === workspaceId)
      .map((c) => c.id);

    if (validIds.length === 0) return { error: "No valid comments found" };

    await prisma.comment.updateMany({
      where: { id: { in: validIds } },
      data: { status: status as CommentStatus },
    });

    revalidatePath("/comments");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to update comments" };
  }
}
