import { notFound } from "next/navigation";
import { prisma } from "@aiu/db";
import { getMediaUrl } from "@/lib/s3";
import { getPublicWorkspaceId } from "@/lib/public-workspace";
import { sanitizeHtml } from "@/lib/sanitize-html";
import { CommentSection } from "./comment-section";
import type { Metadata } from "next";

export const revalidate = 300;

interface SeoData {
  metaTitle?: string;
  metaDescription?: string;
  ogImage?: string;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const workspaceId = await getPublicWorkspaceId();
  const post = await prisma.post.findFirst({
    where: { slug, workspaceId, status: "published", type: "post" },
    include: { featuredMedia: { select: { storageKey: true } } },
  });

  if (!post) return { title: "Post Not Found" };

  const seo = (post.seo as SeoData) || {};
  const title = seo.metaTitle || post.title;
  const description = seo.metaDescription || post.excerpt || "";
  const ogImages: string[] = [];

  if (seo.ogImage) {
    ogImages.push(seo.ogImage);
  } else if (post.featuredMedia) {
    ogImages.push(getMediaUrl(post.featuredMedia.storageKey));
  }

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: ogImages,
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const workspaceId = await getPublicWorkspaceId();

  const post = await prisma.post.findFirst({
    where: { slug, workspaceId, status: "published", type: "post" },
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

  if (!post) {
    notFound();
  }

  const tags = post.postTerms
    .filter((pt) => pt.term.taxonomy.slug === "tag")
    .map((pt) => pt.term);

  return (
    <article className="mx-auto max-w-3xl">
      <header className="mb-8">
        <h1 className="mb-4 text-4xl font-bold leading-tight">{post.title}</h1>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>{post.author.name}</span>
          <span>&middot;</span>
          <time dateTime={post.publishedAt?.toISOString()}>
            {post.publishedAt
              ? new Intl.DateTimeFormat("en-US", {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                }).format(post.publishedAt)
              : ""}
          </time>
        </div>
      </header>

      {post.featuredMedia && (
        <div className="mb-8 overflow-hidden rounded-lg">
          <img
            src={getMediaUrl(post.featuredMedia.storageKey)}
            alt={post.featuredMedia.altText || post.title}
            className="w-full object-cover"
          />
        </div>
      )}

      {/* Post content */}
      <div
        className="prose-content mb-8 max-w-none [&>blockquote]:border-l-4 [&>blockquote]:border-muted-foreground/30 [&>blockquote]:pl-4 [&>blockquote]:italic [&>h1]:mb-4 [&>h1]:mt-8 [&>h1]:text-3xl [&>h1]:font-bold [&>h2]:mb-3 [&>h2]:mt-6 [&>h2]:text-2xl [&>h2]:font-semibold [&>h3]:mb-2 [&>h3]:mt-4 [&>h3]:text-xl [&>h3]:font-semibold [&>img]:mx-auto [&>img]:rounded-lg [&>ol]:my-4 [&>ol]:list-decimal [&>ol]:pl-6 [&>p]:my-4 [&>p]:leading-relaxed [&>pre]:my-4 [&>pre]:overflow-x-auto [&>pre]:rounded-md [&>pre]:bg-muted [&>pre]:p-4 [&>ul]:my-4 [&>ul]:list-disc [&>ul]:pl-6"
        dangerouslySetInnerHTML={{ __html: sanitizeHtml(post.contentHtml || "") }}
      />

      {/* Tags */}
      {tags.length > 0 && (
        <div className="mb-8 flex flex-wrap items-center gap-2 border-t pt-4">
          <span className="text-sm font-medium text-muted-foreground">Tags:</span>
          {tags.map((tag) => (
            <span
              key={tag.id}
              className="rounded-md bg-muted px-2 py-1 text-xs font-medium"
            >
              {tag.name}
            </span>
          ))}
        </div>
      )}

      {/* Comments */}
      <CommentSection postId={post.id} />
    </article>
  );
}
