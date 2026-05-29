import { PostForm } from "../components/post-form";

interface NewPostPageProps {
  searchParams: Promise<{ type?: string }>;
}

export default async function NewPostPage({ searchParams }: NewPostPageProps) {
  const params = await searchParams;
  const type = params.type === "page" ? "page" : "post";

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">
        New {type === "page" ? "Page" : "Post"}
      </h1>
      <PostForm type={type} />
    </div>
  );
}
