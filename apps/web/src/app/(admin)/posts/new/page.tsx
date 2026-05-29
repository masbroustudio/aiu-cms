import { prisma } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { PostForm } from "../components/post-form";

interface NewPostPageProps {
  searchParams: Promise<{ type?: string }>;
}

export default async function NewPostPage({ searchParams }: NewPostPageProps) {
  const params = await searchParams;
  const type = params.type === "page" ? "page" : "post";
  const { workspaceId } = await getCurrentWorkspace();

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

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">
        New {type === "page" ? "Page" : "Post"}
      </h1>
      <PostForm type={type} categories={categories} tags={tags} />
    </div>
  );
}
