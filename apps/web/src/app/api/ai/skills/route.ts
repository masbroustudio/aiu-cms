import { NextResponse } from "next/server";
import { getCurrentWorkspace } from "@/lib/workspace";
import { prisma } from "@aiu/db";

export async function GET() {
  try {
    await getCurrentWorkspace();

    const skills = await prisma.skill.findMany({
      where: { enabled: true },
      select: {
        key: true,
        name: true,
        description: true,
      },
    });

    return NextResponse.json(skills);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Internal server error";
    const status = message.includes("Not authenticated") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
