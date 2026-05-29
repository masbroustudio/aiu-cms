import { NextResponse } from "next/server";
import { prisma } from "@aiu/db";
import { auth } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userWorkspace = await prisma.userWorkspace.findFirst({
      where: { userId: session.user.id },
      orderBy: { workspace: { createdAt: "asc" } },
    });

    if (!userWorkspace) {
      return NextResponse.json({ error: "No workspace" }, { status: 400 });
    }

    const body = await request.json();
    const { id } = body as { id?: string };

    if (id) {
      // Mark a single notification as read
      await prisma.notification.updateMany({
        where: {
          id,
          workspaceId: userWorkspace.workspaceId,
          userId: session.user.id,
        },
        data: { read: true },
      });
    } else {
      // Mark all notifications as read
      await prisma.notification.updateMany({
        where: {
          workspaceId: userWorkspace.workspaceId,
          userId: session.user.id,
          read: false,
        },
        data: { read: true },
      });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
