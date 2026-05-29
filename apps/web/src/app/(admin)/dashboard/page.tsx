import Link from "next/link";
import { prisma, PostStatus, PostType, CommentStatus } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { FileText, FilePlus, MessageSquare, Image, PenLine } from "lucide-react";

export default async function DashboardPage() {
  const { workspaceId } = await getCurrentWorkspace();

  const [
    publishedPosts,
    publishedPages,
    draftCount,
    pendingComments,
    mediaCount,
    recentPosts,
  ] = await Promise.all([
    prisma.post.count({
      where: { workspaceId, type: PostType.post, status: PostStatus.published },
    }),
    prisma.post.count({
      where: { workspaceId, type: PostType.page, status: PostStatus.published },
    }),
    prisma.post.count({
      where: { workspaceId, status: PostStatus.draft },
    }),
    prisma.comment.count({
      where: { post: { workspaceId }, status: CommentStatus.pending },
    }),
    prisma.media.count({
      where: { workspaceId },
    }),
    prisma.post.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, title: true, status: true, createdAt: true, type: true },
    }),
  ]);

  const statusBadgeVariant = (status: string) => {
    switch (status) {
      case "published":
        return "default" as const;
      case "draft":
        return "secondary" as const;
      case "scheduled":
        return "outline" as const;
      default:
        return "secondary" as const;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="mt-1 text-muted-foreground">
          Welcome to AIU CMS admin dashboard.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Posts</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{publishedPosts}</div>
            <p className="text-xs text-muted-foreground">published</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pages</CardTitle>
            <FilePlus className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{publishedPages}</div>
            <p className="text-xs text-muted-foreground">published</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Drafts</CardTitle>
            <PenLine className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{draftCount}</div>
            <p className="text-xs text-muted-foreground">items</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Comments</CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pendingComments}</div>
            <p className="text-xs text-muted-foreground">pending</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Media</CardTitle>
            <Image className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{mediaCount}</div>
            <p className="text-xs text-muted-foreground">files</p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="flex gap-3">
        <Link href="/posts/new?type=post" className={buttonVariants({ variant: "default" })}>
          <FileText className="mr-2 h-4 w-4" />
          New Post
        </Link>
        <Link href="/posts/new?type=page" className={buttonVariants({ variant: "outline" })}>
          <FilePlus className="mr-2 h-4 w-4" />
          New Page
        </Link>
      </div>

      {/* Recent Posts */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recent Posts</CardTitle>
        </CardHeader>
        <CardContent>
          {recentPosts.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No posts yet. Create one to get started.
            </p>
          ) : (
            <div className="space-y-3">
              {recentPosts.map((post) => (
                <div
                  key={post.id}
                  className="flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <Link
                      href={`/posts/${post.id}/edit`}
                      className="text-sm font-medium hover:underline"
                    >
                      {post.title}
                    </Link>
                    <Badge variant={statusBadgeVariant(post.status)}>
                      {post.status}
                    </Badge>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {post.createdAt.toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
