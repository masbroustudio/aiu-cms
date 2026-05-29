import Link from "next/link";
import { prisma } from "@aiu/db";
import { getMediaUrl } from "@/lib/s3";
import { getPublicWorkspaceId } from "@/lib/public-workspace";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Search Blog - AIU CMS",
  description: "Search blog posts",
};

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

export default async function BlogSearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  const query = params.q?.trim() || "";

  const workspaceId = await getPublicWorkspaceId();

  const posts = query
    ? await prisma.post.findMany({
        where: {
          workspaceId,
          status: "published",
          type: "post",
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            { contentHtml: { contains: query, mode: "insensitive" } },
          ],
        },
        orderBy: { publishedAt: "desc" },
        take: 20,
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
      })
    : [];

  return (
    <div>
      <h1 className="mb-4 text-3xl font-bold">Search Blog</h1>

      {/* Search Input */}
      <form action="/blog/search" method="GET" className="mb-8">
        <div className="flex gap-2">
          <input
            type="text"
            name="q"
            defaultValue={query}
            placeholder="Search posts..."
            className="flex h-9 w-full max-w-md rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90"
          >
            Search
          </button>
        </div>
      </form>

      {query && posts.length === 0 && (
        <p className="text-muted-foreground">
          No results found for &ldquo;{query}&rdquo;.
        </p>
      )}

      {posts.length > 0 && (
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
    </div>
  );
}
