"use server";

import { prisma } from "@aiu/db";
import { revalidatePath } from "next/cache";

interface SubmitCommentData {
  postId: string;
  authorName: string;
  authorEmail: string;
  body: string;
  parentId?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function submitComment(
  data: SubmitCommentData
): Promise<{ success: boolean; error?: string }> {
  const { postId, authorName, authorEmail, body, parentId } = data;

  // Validate required fields
  if (!postId || !authorName?.trim() || !authorEmail?.trim() || !body?.trim()) {
    return { success: false, error: "All fields are required." };
  }

  // Validate email format
  if (!EMAIL_REGEX.test(authorEmail.trim())) {
    return { success: false, error: "Please enter a valid email address." };
  }

  // Validate body length
  if (body.trim().length > 5000) {
    return { success: false, error: "Comment is too long (max 5000 characters)." };
  }

  // Validate name length
  if (authorName.trim().length > 200) {
    return { success: false, error: "Name is too long (max 200 characters)." };
  }

  // Verify post exists and is published
  const post = await prisma.post.findFirst({
    where: { id: postId, status: "published", type: "post" },
    select: { id: true, slug: true },
  });

  if (!post) {
    return { success: false, error: "Post not found." };
  }

  // Verify parent comment exists if provided
  if (parentId) {
    const parent = await prisma.comment.findFirst({
      where: { id: parentId, postId },
      select: { id: true },
    });
    if (!parent) {
      return { success: false, error: "Parent comment not found." };
    }
  }

  // Create comment with pending status
  await prisma.comment.create({
    data: {
      postId,
      authorName: authorName.trim(),
      authorEmail: authorEmail.trim(),
      body: body.trim(),
      status: "pending",
      parentId: parentId || null,
    },
  });

  revalidatePath(`/blog/${post.slug}`);

  return { success: true };
}
