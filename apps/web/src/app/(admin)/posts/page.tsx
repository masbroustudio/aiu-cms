import Link from "next/link";
import { prisma, PostStatus, PostType } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { StatusBadge } from "./components/status-badge";
import { PostListActions } from "./components/post-list-actions";
import { PostFilters } from "./components/post-filters";

const PAGE_SIZE = 10;

interface PostsPageProps {
  searchParams: Promise<{
    status?: string;
    type?: string;
    page?: string;
    search?: string;
  }>;
}

export default async function PostsPage({ searchParams }: PostsPageProps) {
  const params = await searchParams;
  const { workspaceId } = await getCurrentWorkspace();

  const statusFilter = params.status as string | undefined;
  const typeFilter = params.type as string | undefined;
  const searchFilter = params.search as string | undefined;
  const page = Math.max(1, parseInt(params.page || "1", 10));

  const where = {
    workspaceId,
    ...(statusFilter && statusFilter !== "all" ? { status: statusFilter as PostStatus } : {}),
    ...(typeFilter && typeFilter !== "all" ? { type: typeFilter as PostType } : {}),
    ...(searchFilter ? { title: { contains: searchFilter, mode: "insensitive" as const } } : {}),
  };

  const [posts, total] = await Promise.all([
    prisma.post.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        author: { select: { name: true, email: true } },
      },
    }),
    prisma.post.count({ where }),
  ]);

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Posts</h1>
          <p className="mt-1 text-muted-foreground">
            Manage your content posts and pages.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/posts/new?type=page"
            className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground h-9 px-4 py-2"
          >
            New Page
          </Link>
          <Link
            href="/posts/new?type=post"
            className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium bg-primary text-primary-foreground shadow hover:bg-primary/90 h-9 px-4 py-2"
          >
            New Post
          </Link>
        </div>
      </div>

      <PostFilters
        currentStatus={statusFilter || "all"}
        currentType={typeFilter || "all"}
        currentSearch={searchFilter || ""}
      />

      {/* Posts Table */}
      <div className="rounded-md border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="h-10 px-4 text-left font-medium">Title</th>
              <th className="h-10 px-4 text-left font-medium">Status</th>
              <th className="h-10 px-4 text-left font-medium">Type</th>
              <th className="h-10 px-4 text-left font-medium">Author</th>
              <th className="h-10 px-4 text-left font-medium">Updated</th>
              <th className="h-10 px-4 text-left font-medium w-10"></th>
            </tr>
          </thead>
          <tbody>
            {posts.length === 0 && (
              <tr>
                <td colSpan={6} className="h-24 text-center text-muted-foreground">
                  No posts found.
                </td>
              </tr>
            )}
            {posts.map((post) => (
              <tr key={post.id} className="border-b">
                <td className="px-4 py-3">
                  <Link
                    href={`/posts/${post.id}/edit`}
                    className="font-medium hover:underline"
                  >
                    {post.title || "(Untitled)"}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={post.status} />
                </td>
                <td className="px-4 py-3 capitalize">{post.type}</td>
                <td className="px-4 py-3">
                  {post.author.name || post.author.email}
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {post.updatedAt.toLocaleDateString()}
                </td>
                <td className="px-4 py-3">
                  <PostListActions postId={post.id} status={post.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {(page - 1) * PAGE_SIZE + 1}-{Math.min(page * PAGE_SIZE, total)} of{" "}
            {total} posts
          </p>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                href={`/posts?page=${page - 1}${statusFilter ? `&status=${statusFilter}` : ""}${typeFilter ? `&type=${typeFilter}` : ""}${searchFilter ? `&search=${searchFilter}` : ""}`}
                className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground h-8 rounded-md px-3 text-xs"
              >
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={`/posts?page=${page + 1}${statusFilter ? `&status=${statusFilter}` : ""}${typeFilter ? `&type=${typeFilter}` : ""}${searchFilter ? `&search=${searchFilter}` : ""}`}
                className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground h-8 rounded-md px-3 text-xs"
              >
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
