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
  };

  const type = post.type === "page" ? "page" as const : "post" as const;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">
        Edit {type === "page" ? "Page" : "Post"}
      </h1>
      <PostForm post={postData} type={type} />
    </div>
  );
}
