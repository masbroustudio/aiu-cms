import { prisma } from "@aiu/db";
import { CommentForm } from "./comment-form";

interface CommentData {
  id: string;
  authorName: string | null;
  body: string;
  createdAt: Date;
  parentId: string | null;
  children: CommentData[];
}

function buildCommentTree(
  comments: Omit<CommentData, "children">[]
): CommentData[] {
  const map = new Map<string, CommentData>();
  const roots: CommentData[] = [];

  for (const comment of comments) {
    map.set(comment.id, { ...comment, children: [] });
  }

  for (const comment of comments) {
    const node = map.get(comment.id)!;
    if (comment.parentId && map.has(comment.parentId)) {
      map.get(comment.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

function CommentItem({
  comment,
  depth,
  postId,
}: {
  comment: CommentData;
  depth: number;
  postId: string;
}) {
  return (
    <div className={depth > 0 ? "ml-6 border-l pl-4" : ""}>
      <div className="mb-4 rounded-md bg-muted/50 p-4">
        <div className="mb-2 flex items-center gap-2 text-sm">
          <span className="font-medium">{comment.authorName || "Anonymous"}</span>
          <span className="text-muted-foreground">&middot;</span>
          <time
            dateTime={comment.createdAt.toISOString()}
            className="text-muted-foreground"
          >
            {new Intl.DateTimeFormat("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            }).format(comment.createdAt)}
          </time>
        </div>
        <p className="whitespace-pre-wrap text-sm">{comment.body}</p>
      </div>
      {comment.children.map((child) => (
        <CommentItem
          key={child.id}
          comment={child}
          depth={depth + 1}
          postId={postId}
        />
      ))}
    </div>
  );
}

export async function CommentSection({ postId }: { postId: string }) {
  const comments = await prisma.comment.findMany({
    where: { postId, status: "approved" },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      authorName: true,
      body: true,
      createdAt: true,
      parentId: true,
    },
  });

  const tree = buildCommentTree(comments);

  return (
    <section className="border-t pt-8">
      <h2 className="mb-6 text-2xl font-semibold">
        Comments {comments.length > 0 && `(${comments.length})`}
      </h2>

      {tree.length > 0 ? (
        <div className="mb-8 space-y-2">
          {tree.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              depth={0}
              postId={postId}
            />
          ))}
        </div>
      ) : (
        <p className="mb-8 text-sm text-muted-foreground">
          No comments yet. Be the first to share your thoughts!
        </p>
      )}

      <CommentForm postId={postId} />
    </section>
  );
}
