import { NextResponse } from "next/server";
import { prisma } from "@aiu/db";
import Redis from "ioredis";

export async function GET() {
  let dbStatus: "connected" | "error" = "error";
  let redisStatus: "connected" | "error" = "error";

  // Check DB connectivity
  try {
    await prisma.$queryRawUnsafe("SELECT 1");
    dbStatus = "connected";
  } catch {
    dbStatus = "error";
  }

  // Check Redis connectivity
  try {
    const redisUrl = process.env.REDIS_URL;
    if (redisUrl) {
      const redis = new Redis(redisUrl, { lazyConnect: true, connectTimeout: 3000 });
      await redis.ping();
      await redis.quit();
      redisStatus = "connected";
    }
  } catch {
    redisStatus = "error";
  }

  const allOk = dbStatus === "connected" && redisStatus === "connected";

  return NextResponse.json(
    {
      status: allOk ? "ok" : "error",
      db: dbStatus,
      redis: redisStatus,
      timestamp: new Date().toISOString(),
    },
    { status: allOk ? 200 : 503 }
  );
}
