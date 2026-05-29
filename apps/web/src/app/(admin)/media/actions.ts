"use server";

import { prisma } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { requirePermission } from "@/lib/rbac";
import { uploadToS3, deleteFromS3 } from "@/lib/s3-upload";
import { revalidatePath } from "next/cache";
import { randomUUID } from "crypto";

export async function uploadMedia(formData: FormData) {
  const ctx = await getCurrentWorkspace();
  await requirePermission(ctx.userId, ctx.workspaceId, "media:upload");

  const file = formData.get("file") as File;
  if (!file) throw new Error("No file provided");

  const buffer = Buffer.from(await file.arrayBuffer());
  const ext = file.name.split(".").pop() || "";
  const now = new Date();
  const key = `media/${ctx.workspaceId}/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/${randomUUID()}.${ext}`;

  await uploadToS3(buffer, key, file.type);

  const media = await prisma.media.create({
    data: {
      workspaceId: ctx.workspaceId,
      storageKey: key,
      mimeType: file.type,
      sizeBytes: BigInt(file.size),
      altText: "",
    },
  });

  revalidatePath("/media");
  return { id: media.id, storageKey: media.storageKey };
}

export async function deleteMedia(id: string) {
  const ctx = await getCurrentWorkspace();
  await requirePermission(ctx.userId, ctx.workspaceId, "media:delete");

  const media = await prisma.media.findFirst({
    where: { id, workspaceId: ctx.workspaceId },
  });
  if (!media) throw new Error("Media not found");

  await deleteFromS3(media.storageKey);
  await prisma.media.delete({ where: { id } });

  revalidatePath("/media");
}

export async function updateMediaAltText(id: string, altText: string) {
  const ctx = await getCurrentWorkspace();

  await prisma.media.update({
    where: { id },
    data: { altText },
  });

  revalidatePath("/media");
}

export interface MediaListItem {
  id: string;
  workspaceId: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  altText: string | null;
  variants: unknown;
  createdAt: Date;
}

export interface MediaListResult {
  items: MediaListItem[];
  total: number;
  page: number;
  totalPages: number;
}

export async function getMediaList(params: {
  page?: number;
  search?: string;
}): Promise<MediaListResult> {
  const ctx = await getCurrentWorkspace();
  const page = params.page || 1;
  const perPage = 12;
  const skip = (page - 1) * perPage;

  const where: Record<string, unknown> = { workspaceId: ctx.workspaceId };
  if (params.search) {
    where.storageKey = { contains: params.search, mode: "insensitive" };
  }

  const [items, total] = await Promise.all([
    prisma.media.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: perPage,
    }),
    prisma.media.count({ where }),
  ]);

  return {
    items: items.map((item) => ({
      ...item,
      sizeBytes: Number(item.sizeBytes),
    })),
    total,
    page,
    totalPages: Math.ceil(total / perPage),
  };
}
