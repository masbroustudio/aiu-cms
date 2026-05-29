import { S3Client } from "@aws-sdk/client-s3";
import { getEnv } from "./env";

let s3Client: S3Client | null = null;

export function getS3Client(): S3Client {
  if (s3Client) return s3Client;
  const env = getEnv();

  if (!env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) {
    throw new Error(
      "S3 credentials not configured. Set S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY environment variables."
    );
  }

  s3Client = new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
    forcePathStyle: env.S3_FORCE_PATH_STYLE === "true",
  });
  return s3Client;
}

export function getMediaUrl(
  storageKey: string,
  variant?: "thumbnail" | "medium" | "large"
): string {
  let key = storageKey;
  if (variant) {
    const suffixMap = { thumbnail: "thumb", medium: "medium", large: "large" };
    const lastDot = key.lastIndexOf(".");
    if (lastDot > -1) {
      key = `${key.substring(0, lastDot)}-${suffixMap[variant]}.webp`;
    }
  }
  const env = getEnv();
  if (env.S3_FORCE_PATH_STYLE === "true" && env.S3_ENDPOINT) {
    return `${env.S3_ENDPOINT}/${env.S3_BUCKET}/${key}`;
  }
  return `https://${env.S3_BUCKET}.s3.${env.S3_REGION}.amazonaws.com/${key}`;
}
