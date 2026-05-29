"use server";

import { prisma } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { requirePermission } from "@/lib/rbac";
import { uploadToS3, deleteFromS3 } from "@/lib/s3-upload";
import { revalidatePath } from "next/cache";
import { randomUUID } from "crypto";
import { createAuditLog } from "@/lib/audit";
import sharp from "sharp";
import { isProcessableImage, generateVariants } from "@/lib/image-variants";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/svg+xml",
  "application/pdf",
  "video/mp4",
  "video/webm",
]);

const ALLOWED_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "gif",
  "webp",
  "svg",
  "pdf",
  "mp4",
  "webm",
]);

export async function uploadMedia(formData: FormData) {
  const ctx = await getCurrentWorkspace();
  await requirePermission(ctx.userId, ctx.workspaceId, "media:upload");

  const file = formData.get("file") as File;
  if (!file) throw new Error("No file provided");

  // Validate file size
  if (file.size > MAX_FILE_SIZE) {
    throw new Error("File too large. Maximum size is 10MB.");
  }

  // Validate extension
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error(
      `File type not allowed. Allowed extensions: ${[...ALLOWED_EXTENSIONS].join(", ")}`
    );
  }

  // Validate MIME type
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error(
      `MIME type not allowed. Allowed types: ${[...ALLOWED_MIME_TYPES].join(", ")}`
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  // Double-check size from actual buffer
  if (buffer.length > MAX_FILE_SIZE) {
    throw new Error("File too large. Maximum size is 10MB.");
  }

  const now = new Date();
  const key = `media/${ctx.workspaceId}/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/${randomUUID()}.${ext}`;

  await uploadToS3(buffer, key, file.type);

  // Generate image variants and get original dimensions
  let width: number | null = null;
  let height: number | null = null;
  let variantsData: Record<string, { key: string; width: number; height: number }> | null = null;

  if (isProcessableImage(file.type)) {
    // Get original image dimensions
    const metadata = await sharp(buffer).metadata();
    width = metadata.width ?? null;
    height = metadata.height ?? null;

    // Generate and upload variants
    const variants = await generateVariants(buffer, file.type);
    variantsData = {};

    for (const variant of variants) {
      const lastDot = key.lastIndexOf(".");
      const variantKey =
        lastDot > -1
          ? `${key.substring(0, lastDot)}-${variant.suffix}.webp`
          : `${key}-${variant.suffix}.webp`;

      await uploadToS3(variant.buffer, variantKey, variant.contentType);

      const variantName =
        variant.suffix === "thumb" ? "thumbnail" : variant.suffix;
      variantsData[variantName] = {
        key: variantKey,
        width: variant.width,
        height: variant.height,
      };
    }
  }

  const media = await prisma.media.create({
    data: {
      workspaceId: ctx.workspaceId,
      storageKey: key,
      mimeType: file.type,
      sizeBytes: BigInt(file.size),
      width,
      height,
      altText: "",
      variants: variantsData ?? undefined,
    },
  });

  await createAuditLog({
    workspaceId: ctx.workspaceId,
    actorId: ctx.userId,
    action: "media.upload",
    targetType: "media",
    targetId: media.id,
    metadata: { mimeType: file.type, sizeBytes: file.size },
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

  // Delete variants from S3
  if (media.variants && typeof media.variants === "object") {
    const variants = media.variants as Record<string, { key?: string }>;
    for (const variant of Object.values(variants)) {
      if (variant?.key) {
        try {
          await deleteFromS3(variant.key);
        } catch {
          // Continue even if variant delete fails
        }
      }
    }
  }

  // Delete original
  await deleteFromS3(media.storageKey);
  await prisma.media.delete({ where: { id } });

  await createAuditLog({
    workspaceId: ctx.workspaceId,
    actorId: ctx.userId,
    action: "media.delete",
    targetType: "media",
    targetId: id,
    metadata: { storageKey: media.storageKey },
  });

  revalidatePath("/media");
}

export async function updateMediaAltText(id: string, altText: string) {
  const ctx = await getCurrentWorkspace();
  await requirePermission(ctx.userId, ctx.workspaceId, "media:upload");

  const media = await prisma.media.findFirst({
    where: { id, workspaceId: ctx.workspaceId },
  });
  if (!media) throw new Error("Media not found");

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
