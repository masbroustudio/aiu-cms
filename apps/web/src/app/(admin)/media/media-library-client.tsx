"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Upload, Search } from "lucide-react";
import { MediaGrid } from "@/components/media/media-grid";
import { UploadDialog } from "@/components/media/upload-dialog";

interface MediaItem {
  id: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  altText: string | null;
  createdAt: Date;
}

interface MediaLibraryClientProps {
  items: MediaItem[];
  page: number;
  totalPages: number;
  total: number;
  initialSearch: string;
}

export function MediaLibraryClient({
  items,
  page,
  totalPages,
  total,
  initialSearch,
}: MediaLibraryClientProps) {
  const router = useRouter();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [searchValue, setSearchValue] = useState(initialSearch);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchValue) params.set("search", searchValue);
    params.set("page", "1");
    router.push(`/media?${params.toString()}`);
  };

  const handleUploadComplete = () => {
    router.refresh();
  };

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <form onSubmit={handleSearch} className="flex flex-1 gap-2 max-w-md">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search media..."
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              className="pl-9"
            />
          </div>
          <Button type="submit" variant="outline" size="sm">
            Search
          </Button>
        </form>
        <Button onClick={() => setUploadOpen(true)}>
          <Upload className="h-4 w-4 mr-2" />
          Upload
        </Button>
      </div>

      {total > 0 && (
        <p className="text-sm text-muted-foreground">{total} file(s)</p>
      )}

      <MediaGrid items={items} page={page} totalPages={totalPages} />

      <UploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        onUploadComplete={handleUploadComplete}
      />
    </>
  );
}
