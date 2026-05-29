import sharp from "sharp";

export interface ImageVariant {
  suffix: string;
  buffer: Buffer;
  width: number;
  height: number;
  contentType: string;
}

const PROCESSABLE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export function isProcessableImage(mimeType: string): boolean {
  return PROCESSABLE_TYPES.has(mimeType);
}

export async function generateVariants(
  buffer: Buffer,
  mimeType: string
): Promise<ImageVariant[]> {
  if (!isProcessableImage(mimeType)) return [];

  const format = mimeType === "image/png" ? "png" : "webp";
  const outputType = format === "png" ? "image/png" : "image/webp";

  const variants: ImageVariant[] = [];

  // Thumbnail: 150x150 cover crop
  const thumb = await sharp(buffer)
    .resize(150, 150, { fit: "cover" })
    .toFormat(format, { quality: 80 })
    .toBuffer({ resolveWithObject: true });
  variants.push({
    suffix: "thumb",
    buffer: thumb.data,
    width: thumb.info.width,
    height: thumb.info.height,
    contentType: outputType,
  });

  // Medium: max 600px wide
  const medium = await sharp(buffer)
    .resize(600, undefined, { fit: "inside", withoutEnlargement: true })
    .toFormat(format, { quality: 80 })
    .toBuffer({ resolveWithObject: true });
  variants.push({
    suffix: "medium",
    buffer: medium.data,
    width: medium.info.width,
    height: medium.info.height,
    contentType: outputType,
  });

  // Large: max 1200px wide
  const large = await sharp(buffer)
    .resize(1200, undefined, { fit: "inside", withoutEnlargement: true })
    .toFormat(format, { quality: 80 })
    .toBuffer({ resolveWithObject: true });
  variants.push({
    suffix: "large",
    buffer: large.data,
    width: large.info.width,
    height: large.info.height,
    contentType: outputType,
  });

  return variants;
}
