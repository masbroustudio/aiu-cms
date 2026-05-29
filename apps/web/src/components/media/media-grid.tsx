"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getMediaUrl } from "@/lib/s3";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { MediaDetailDialog } from "./media-detail-dialog";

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

interface MediaGridProps {
  items: MediaItem[];
  page: number;
  totalPages: number;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFilenameFromKey(key: string): string {
  const parts = key.split("/");
  return parts[parts.length - 1] || key;
}

export function MediaGrid({ items, page, totalPages }: MediaGridProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const handlePageChange = (newPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(newPage));
    router.push(`/media?${params.toString()}`);
  };

  const handleMediaClick = (item: MediaItem) => {
    setSelectedMedia(item);
    setDetailOpen(true);
  };

  return (
    <>
      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12 text-center">
          <p className="text-muted-foreground">No media files found</p>
          <p className="text-sm text-muted-foreground mt-1">
            Upload files to get started
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {items.map((item) => (
            <button
              key={item.id}
              onClick={() => handleMediaClick(item)}
              className="group relative flex flex-col overflow-hidden rounded-lg border bg-card text-left transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="relative aspect-square bg-muted">
                {item.mimeType.startsWith("image/") ? (
                  <img
                    src={getMediaUrl(item.storageKey, "thumbnail")}
                    alt={item.altText || getFilenameFromKey(item.storageKey)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <span className="text-xs font-medium uppercase text-muted-foreground">
                      {item.mimeType.split("/")[1]}
                    </span>
                  </div>
                )}
              </div>
              <div className="p-2">
                <p className="truncate text-xs font-medium">
                  {getFilenameFromKey(item.storageKey)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatFileSize(item.sizeBytes)}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-6">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePageChange(page - 1)}
            disabled={page <= 1}
          >
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePageChange(page + 1)}
            disabled={page >= totalPages}
          >
            Next
          </Button>
        </div>
      )}

      {/* Detail Dialog */}
      <MediaDetailDialog
        media={selectedMedia}
        open={detailOpen}
        onOpenChange={setDetailOpen}
      />
    </>
  );
}
