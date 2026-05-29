"use client";

import { useState, useRef, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Upload } from "lucide-react";
import { uploadMedia } from "@/app/(admin)/media/actions";

interface UploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUploadComplete?: () => void;
}

interface UploadItem {
  file: File;
  status: "pending" | "uploading" | "done" | "error";
  error?: string;
}

export function UploadDialog({
  open,
  onOpenChange,
  onUploadComplete,
}: UploadDialogProps) {
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback(async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    const items: UploadItem[] = fileArray.map((file) => ({
      file,
      status: "pending" as const,
    }));

    setUploads(items);

    for (let i = 0; i < items.length; i++) {
      setUploads((prev) =>
        prev.map((u, idx) =>
          idx === i ? { ...u, status: "uploading" } : u
        )
      );

      try {
        const formData = new FormData();
        formData.set("file", items[i]!.file);
        await uploadMedia(formData);

        setUploads((prev) =>
          prev.map((u, idx) =>
            idx === i ? { ...u, status: "done" } : u
          )
        );
      } catch (err) {
        setUploads((prev) =>
          prev.map((u, idx) =>
            idx === i
              ? {
                  ...u,
                  status: "error",
                  error: err instanceof Error ? err.message : "Upload failed",
                }
              : u
          )
        );
      }
    }

    onUploadComplete?.();
  }, [onUploadComplete]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFiles(e.target.files);
    }
  };

  const handleClose = (value: boolean) => {
    if (!value) {
      setUploads([]);
    }
    onOpenChange(value);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Upload Media</DialogTitle>
          <DialogDescription>
            Drag and drop files or click to browse
          </DialogDescription>
        </DialogHeader>

        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 transition-colors ${
            isDragging
              ? "border-primary bg-primary/5"
              : "border-muted-foreground/25 hover:border-primary/50"
          }`}
        >
          <Upload className="h-8 w-8 text-muted-foreground" />
          <p className="mt-2 text-sm text-muted-foreground">
            Click or drag files here
          </p>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx"
            onChange={handleInputChange}
            className="hidden"
          />
        </div>

        {/* Upload progress */}
        {uploads.length > 0 && (
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {uploads.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded border px-3 py-2 text-sm"
              >
                <span className="truncate max-w-[200px]">
                  {item.file.name}
                </span>
                <span className="ml-2 shrink-0">
                  {item.status === "pending" && (
                    <span className="text-muted-foreground">Waiting</span>
                  )}
                  {item.status === "uploading" && (
                    <span className="text-blue-600">Uploading...</span>
                  )}
                  {item.status === "done" && (
                    <span className="text-green-600">Done</span>
                  )}
                  {item.status === "error" && (
                    <span className="text-destructive">{item.error}</span>
                  )}
                </span>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
