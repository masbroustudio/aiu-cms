import { getMediaList } from "./actions";
import { MediaLibraryClient } from "./media-library-client";

interface MediaPageProps {
  searchParams: Promise<{ page?: string; search?: string }>;
}

export default async function MediaPage({ searchParams }: MediaPageProps) {
  const params = await searchParams;
  const page = params.page ? parseInt(params.page, 10) : 1;
  const search = params.search || "";

  const mediaData = await getMediaList({ page, search });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Media</h1>
        <p className="mt-1 text-muted-foreground">
          Manage your media assets
        </p>
      </div>
      <MediaLibraryClient
        items={mediaData.items}
        page={mediaData.page}
        totalPages={mediaData.totalPages}
        total={mediaData.total}
        initialSearch={search}
      />
    </div>
  );
}
