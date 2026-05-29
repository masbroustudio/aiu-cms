import { NextResponse } from "next/server";
import { prisma } from "@aiu/db";
import { auth } from "@/lib/auth";

export async function GET(): Promise<NextResponse> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ notifications: [] }, { status: 401 });
    }

    const userWorkspace = await prisma.userWorkspace.findFirst({
      where: { userId: session.user.id },
      orderBy: { workspace: { createdAt: "asc" } },
    });

    if (!userWorkspace) {
      return NextResponse.json({ notifications: [] });
    }

    const notifications = await prisma.notification.findMany({
      where: {
        workspaceId: userWorkspace.workspaceId,
        userId: session.user.id,
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    return NextResponse.json({ notifications });
  } catch {
    return NextResponse.json({ notifications: [] }, { status: 500 });
  }
}
