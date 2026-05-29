import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { Badge } from "@/components/ui/badge";
import { RestoreRevisionButton } from "./restore-button";

interface RevisionsPageProps {
  params: Promise<{ id: string }>;
}

export default async function RevisionsPage({ params }: RevisionsPageProps) {
  const { id } = await params;
  const { workspaceId } = await getCurrentWorkspace();

  const post = await prisma.post.findFirst({
    where: { id, workspaceId },
  });

  if (!post) {
    notFound();
  }

  const revisions = await prisma.revision.findMany({
    where: { postId: id },
    orderBy: { createdAt: "desc" },
    include: {
      editor: { select: { name: true, email: true } },
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Revision History</h1>
          <p className="mt-1 text-muted-foreground">
            {post.title}
          </p>
        </div>
        <Link
          href={`/posts/${id}/edit`}
          className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground h-9 px-4 py-2"
        >
          Back to Edit
        </Link>
      </div>

      <div className="space-y-2">
        {revisions.length === 0 && (
          <p className="text-muted-foreground py-8 text-center">
            No revisions found.
          </p>
        )}
        {revisions.map((revision) => (
          <div
            key={revision.id}
            className="flex items-center justify-between rounded-lg border p-4"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">
                  {revision.createdAt.toLocaleString()}
                </span>
                {revision.note && (
                  <NoteBadge note={revision.note} />
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                by {revision.editor.name || revision.editor.email}
              </p>
            </div>
            <RestoreRevisionButton postId={id} revisionId={revision.id} />
          </div>
        ))}
      </div>
    </div>
  );
}

function NoteBadge({ note }: { note: string }) {
  const variant = note === "autosave"
    ? "secondary"
    : note === "restore"
      ? "outline"
      : "default";
  return (
    <Badge variant={variant as "default" | "secondary" | "outline"} className="text-xs">
      {note}
    </Badge>
  );
}
