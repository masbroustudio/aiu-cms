import { NextResponse } from "next/server";
import { prisma } from "@aiu/db";
import Redis from "ioredis";

const startedAt = new Date(Date.now() - process.uptime() * 1000).toISOString();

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
      try {
        await redis.ping();
        redisStatus = "connected";
      } catch {
        redisStatus = "error";
      } finally {
        await redis.quit();
      }
    }
  } catch {
    redisStatus = "error";
  }

  const allOk = dbStatus === "connected" && redisStatus === "connected";

  return NextResponse.json(
    {
      status: allOk ? "ok" : "error",
      version: "0.1.0",
      uptime: process.uptime(),
      startedAt,
      db: dbStatus,
      redis: redisStatus,
      timestamp: new Date().toISOString(),
    },
    { status: allOk ? 200 : 503 }
  );
}
