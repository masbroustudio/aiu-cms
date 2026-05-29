import Link from "next/link";
import { prisma } from "@aiu/db";
import { getMediaUrl } from "@/lib/s3";
import { getPublicWorkspaceId } from "@/lib/public-workspace";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Blog - AIU CMS",
  description: "Latest posts",
};

const POSTS_PER_PAGE = 10;

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;
  const page = Math.max(1, parseInt(params.page || "1", 10));
  const skip = (page - 1) * POSTS_PER_PAGE;

  const workspaceId = await getPublicWorkspaceId();

  const [posts, totalCount] = await Promise.all([
    prisma.post.findMany({
      where: {
        workspaceId,
        status: "published",
        type: "post",
      },
      orderBy: { publishedAt: "desc" },
      skip,
      take: POSTS_PER_PAGE,
      include: {
        author: { select: { name: true } },
        featuredMedia: { select: { storageKey: true, altText: true } },
        postTerms: {
          include: {
            term: {
              include: {
                taxonomy: { select: { slug: true } },
              },
            },
          },
        },
      },
    }),
    prisma.post.count({
      where: {
        workspaceId,
        status: "published",
        type: "post",
      },
    }),
  ]);

  const totalPages = Math.ceil(totalCount / POSTS_PER_PAGE);

  return (
    <div>
      <h1 className="mb-8 text-3xl font-bold">Blog</h1>

      {posts.length === 0 ? (
        <p className="text-muted-foreground">No posts published yet.</p>
      ) : (
        <div className="grid gap-8 sm:grid-cols-2">
          {posts.map((post) => {
            const categories = post.postTerms
              .filter((pt) => pt.term.taxonomy.slug === "category")
              .map((pt) => pt.term);

            const excerpt =
              post.excerpt ||
              (post.contentHtml
                ? stripHtml(post.contentHtml).slice(0, 150) + "..."
                : "");

            return (
              <article
                key={post.id}
                className="flex flex-col overflow-hidden rounded-lg border bg-card"
              >
                {post.featuredMedia && (
                  <div className="aspect-video overflow-hidden">
                    <img
                      src={getMediaUrl(post.featuredMedia.storageKey)}
                      alt={post.featuredMedia.altText || post.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
                <div className="flex flex-1 flex-col p-4">
                  {categories.length > 0 && (
                    <div className="mb-2 flex flex-wrap gap-1">
                      {categories.map((cat) => (
                        <span
                          key={cat.id}
                          className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
                        >
                          {cat.name}
                        </span>
                      ))}
                    </div>
                  )}
                  <h2 className="mb-2 text-xl font-semibold">
                    <Link
                      href={`/blog/${post.slug}`}
                      className="hover:underline"
                    >
                      {post.title}
                    </Link>
                  </h2>
                  <p className="mb-4 flex-1 text-sm text-muted-foreground">
                    {excerpt}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{post.author.name}</span>
                    <span>&middot;</span>
                    <time dateTime={post.publishedAt?.toISOString()}>
                      {post.publishedAt
                        ? new Intl.DateTimeFormat("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          }).format(post.publishedAt)
                        : ""}
                    </time>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-4">
          {page > 1 && (
            <Link
              href={`/blog?page=${page - 1}`}
              className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent"
            >
              Previous
            </Link>
          )}
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          {page < totalPages && (
            <Link
              href={`/blog?page=${page + 1}`}
              className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent"
            >
              Next
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
