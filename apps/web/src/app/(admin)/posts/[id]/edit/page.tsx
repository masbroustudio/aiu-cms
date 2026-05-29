import { notFound } from "next/navigation";
import { prisma } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { PostForm } from "../../components/post-form";

interface EditPostPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditPostPage({ params }: EditPostPageProps) {
  const { id } = await params;
  const { workspaceId } = await getCurrentWorkspace();

  const post = await prisma.post.findFirst({
    where: { id, workspaceId },
    include: { postTerms: { select: { termId: true } } },
  });

  if (!post) {
    notFound();
  }

  const postData = {
    id: post.id,
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    contentJson: post.contentJson as Record<string, unknown> | null,
    status: post.status,
    seo: post.seo as { metaTitle?: string; metaDescription?: string; ogImage?: string } | null,
    featuredMediaId: post.featuredMediaId,
    termIds: post.postTerms.map((pt) => pt.termId),
  };

  // Load taxonomy terms for the selector
  const taxonomies = await prisma.taxonomy.findMany({
    where: { workspaceId },
    include: { terms: { orderBy: { name: "asc" } } },
  });

  const categories = taxonomies
    .find((t) => t.slug === "category")
    ?.terms.map((t) => ({ id: t.id, name: t.name, slug: t.slug, parentId: t.parentId })) || [];
  const tags = taxonomies
    .find((t) => t.slug === "tag")
    ?.terms.map((t) => ({ id: t.id, name: t.name, slug: t.slug, parentId: t.parentId })) || [];

  const type = post.type === "page" ? "page" as const : "post" as const;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">
        Edit {type === "page" ? "Page" : "Post"}
      </h1>
      <PostForm post={postData} type={type} categories={categories} tags={tags} />
    </div>
  );
}
