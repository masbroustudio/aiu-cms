import matter from "gray-matter";

export interface MarkdownPost {
  title: string;
  slug: string;
  status: string;
  excerpt: string;
  publishedAt: string | null;
  categories: string[];
  tags: string[];
  content: string;
}

export interface MarkdownExportInput {
  title: string;
  slug: string;
  status: string;
  excerpt?: string | null;
  publishedAt?: Date | null;
  categories?: string[];
  tags?: string[];
  contentHtml?: string | null;
  contentJson?: unknown;
}

export function exportPostToMarkdown(post: MarkdownExportInput): string {
  const frontmatterData: Record<string, unknown> = {
    title: post.title,
    slug: post.slug,
    status: post.status,
  };

  if (post.publishedAt) {
    frontmatterData.date = post.publishedAt.toISOString();
  }

  if (post.excerpt) {
    frontmatterData.excerpt = post.excerpt;
  }

  if (post.categories && post.categories.length > 0) {
    frontmatterData.categories = post.categories;
  }

  if (post.tags && post.tags.length > 0) {
    frontmatterData.tags = post.tags;
  }

  let body = "";
  if (post.contentHtml) {
    body = post.contentHtml;
  } else if (post.contentJson) {
    body = `<!-- contentJson: ${JSON.stringify(post.contentJson)} -->`;
  }

  return matter.stringify(body, frontmatterData);
}

export function importMarkdownPost(markdownContent: string): MarkdownPost {
  const { data, content } = matter(markdownContent);

  const title = (data.title as string) || "Untitled";
  const slug = (data.slug as string) || "";
  const status = (data.status as string) || "draft";
  const excerpt = (data.excerpt as string) || "";
  const dateStr = data.date ? new Date(data.date as string).toISOString() : null;
  const categories = Array.isArray(data.categories) ? data.categories : [];
  const tags = Array.isArray(data.tags) ? data.tags : [];

  return {
    title,
    slug,
    status,
    excerpt,
    publishedAt: dateStr,
    categories,
    tags,
    content: content.trim(),
  };
}
