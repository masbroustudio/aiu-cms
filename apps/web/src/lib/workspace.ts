import { auth } from "./auth";
import { prisma } from "@aiu/db";

export interface WorkspaceContext {
  userId: string;
  workspaceId: string;
  workspace: {
    id: string;
    name: string;
    slug: string;
    status: string;
    createdAt: Date;
    updatedAt: Date;
  };
  role: {
    id: string;
    workspaceId: string;
    name: string;
    permissions: unknown;
    createdAt: Date;
  };
  permissions: string[];
}

export async function getCurrentWorkspace(): Promise<WorkspaceContext> {
  const session = await auth();
  if (!session?.user?.id) {
    throw new Error("Not authenticated");
  }

  const userWorkspace = await prisma.userWorkspace.findFirst({
    where: { userId: session.user.id },
    include: { workspace: true, role: true },
    orderBy: { workspace: { createdAt: "asc" } },
  });

  if (!userWorkspace) {
    throw new Error("No workspace found for user");
  }

  return {
    userId: session.user.id,
    workspaceId: userWorkspace.workspaceId,
    workspace: userWorkspace.workspace,
    role: userWorkspace.role,
    permissions: (userWorkspace.role.permissions as string[]) || [],
  };
}
