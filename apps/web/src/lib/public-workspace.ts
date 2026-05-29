import { prisma } from "@aiu/db";

/**
 * Resolves the default workspace for public routes.
 * In v1 (single-workspace deployment), this returns the first workspace in the DB.
 * Future versions can resolve by subdomain, path prefix, or env var.
 */
export async function getPublicWorkspaceId(): Promise<string> {
  const workspace = await prisma.workspace.findFirst({
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });
  if (!workspace) {
    throw new Error("No workspace found");
  }
  return workspace.id;
}
