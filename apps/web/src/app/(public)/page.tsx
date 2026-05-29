import Link from "next/link";
import { prisma } from "@aiu/db";
import { getMediaUrl } from "@/lib/s3";
import { getPublicWorkspaceId } from "@/lib/public-workspace";

export const dynamic = "force-dynamic";

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

export default async function HomePage() {
  const workspaceId = await getPublicWorkspaceId();

  const posts = await prisma.post.findMany({
    where: {
      workspaceId,
      status: "published",
      type: "post",
    },
    orderBy: { publishedAt: "desc" },
    take: 3,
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
  });

  return (
    <div>
      {/* Hero section */}
      <section className="py-12 text-center md:py-20">
        <h1 className="mb-4 text-4xl font-bold md:text-5xl">AIU CMS</h1>
        <p className="mx-auto max-w-2xl text-lg text-muted-foreground">
          AI-powered content management system. Explore our latest posts and
          pages.
        </p>
        <div className="mt-6">
          <Link
            href="/blog"
            className="inline-flex rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            View all posts
          </Link>
        </div>
      </section>

      {/* Latest posts */}
      {posts.length > 0 && (
        <section>
          <h2 className="mb-6 text-2xl font-semibold">Latest Posts</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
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
                    <h3 className="mb-2 text-lg font-semibold">
                      <Link
                        href={`/blog/${post.slug}`}
                        className="hover:underline"
                      >
                        {post.title}
                      </Link>
                    </h3>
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
          <div className="mt-8 text-center">
            <Link
              href="/blog"
              className="text-sm font-medium text-primary hover:underline"
            >
              View all posts &rarr;
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
