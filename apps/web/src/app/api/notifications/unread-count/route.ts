import { NextResponse } from "next/server";
import { prisma } from "@aiu/db";
import { auth } from "@/lib/auth";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ count: 0 }, { status: 401 });
    }

    const userWorkspace = await prisma.userWorkspace.findFirst({
      where: { userId: session.user.id },
      orderBy: { workspace: { createdAt: "asc" } },
    });

    if (!userWorkspace) {
      return NextResponse.json({ count: 0 });
    }

    const count = await prisma.notification.count({
      where: {
        workspaceId: userWorkspace.workspaceId,
        userId: session.user.id,
        read: false,
      },
    });

    return NextResponse.json({ count });
  } catch {
    return NextResponse.json({ count: 0 }, { status: 500 });
  }
}
