import { CommentsList } from "./comments-list";
import { getComments, getCommentCounts } from "./actions";

export default async function CommentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const params = await searchParams;
  const status = params.status || undefined;
  const page = params.page ? parseInt(params.page, 10) : 1;

  const [data, counts] = await Promise.all([
    getComments({ status, page }),
    getCommentCounts(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Comments</h1>
        <p className="mt-1 text-muted-foreground">
          Moderate and manage comments on your content.
        </p>
      </div>

      <CommentsList
        comments={data.comments}
        counts={counts}
        currentStatus={status || "all"}
        currentPage={page}
        totalPages={data.totalPages}
      />
    </div>
  );
}
