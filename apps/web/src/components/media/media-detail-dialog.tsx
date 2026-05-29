"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getMediaUrl } from "@/lib/s3";
import { deleteMedia, updateMediaAltText } from "@/app/(admin)/media/actions";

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

interface MediaDetailDialogProps {
  media: MediaItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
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

export function MediaDetailDialog({
  media,
  open,
  onOpenChange,
}: MediaDetailDialogProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [altText, setAltText] = useState(media?.altText || "");
  const [copied, setCopied] = useState(false);

  // Sync alt text when media changes
  if (media && altText !== (media.altText || "") && !isPending) {
    setAltText(media.altText || "");
  }

  if (!media) return null;

  const url = getMediaUrl(media.storageKey);
  const filename = getFilenameFromKey(media.storageKey);

  const handleSaveAltText = () => {
    startTransition(async () => {
      await updateMediaAltText(media.id, altText);
    });
  };

  const handleCopyUrl = async () => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDelete = () => {
    startTransition(async () => {
      await deleteMedia(media.id);
      onOpenChange(false);
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Media Details</DialogTitle>
          <DialogDescription>{filename}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 md:grid-cols-2">
          {/* Preview */}
          <div className="aspect-square overflow-hidden rounded-lg border bg-muted">
            {media.mimeType.startsWith("image/") ? (
              <img
                src={url}
                alt={media.altText || filename}
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex h-full items-center justify-center">
                <span className="text-lg font-medium uppercase text-muted-foreground">
                  {media.mimeType.split("/")[1]}
                </span>
              </div>
            )}
          </div>

          {/* Details */}
          <div className="space-y-4">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Filename</Label>
              <p className="text-sm break-all">{filename}</p>
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Type</Label>
              <p className="text-sm">{media.mimeType}</p>
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Size</Label>
              <p className="text-sm">{formatFileSize(media.sizeBytes)}</p>
            </div>

            {media.width && media.height && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">
                  Dimensions
                </Label>
                <p className="text-sm">
                  {media.width} x {media.height}
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="alt-text">Alt Text</Label>
              <div className="flex gap-2">
                <Input
                  id="alt-text"
                  value={altText}
                  onChange={(e) => setAltText(e.target.value)}
                  placeholder="Describe this image..."
                />
                <Button
                  size="sm"
                  onClick={handleSaveAltText}
                  disabled={isPending}
                >
                  Save
                </Button>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={handleCopyUrl}>
                {copied ? "Copied!" : "Copy URL"}
              </Button>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" size="sm">
                    Delete
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete media?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will permanently delete this file from storage. This
                      action cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleDelete}>
                      Delete
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
