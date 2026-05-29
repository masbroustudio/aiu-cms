"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Link from "next/link";
import {
  updateCommentStatus,
  deleteComment,
  bulkUpdateComments,
} from "./actions";

interface Comment {
  id: string;
  body: string;
  authorName: string | null;
  authorEmail: string | null;
  status: string;
  createdAt: string;
  postId: string;
  postTitle: string;
}

interface CommentsListProps {
  comments: Comment[];
  counts: {
    all: number;
    pending: number;
    approved: number;
    spam: number;
    trash: number;
  };
  currentStatus: string;
  currentPage: number;
  totalPages: number;
}

const statusColors: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800",
  approved: "bg-green-100 text-green-800",
  spam: "bg-red-100 text-red-800",
  trash: "bg-gray-100 text-gray-800",
};

export function CommentsList({
  comments,
  counts,
  currentStatus,
  currentPage,
  totalPages,
}: CommentsListProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState("");

  const tabs = [
    { value: "all", label: "All", count: counts.all },
    { value: "pending", label: "Pending", count: counts.pending },
    { value: "approved", label: "Approved", count: counts.approved },
    { value: "spam", label: "Spam", count: counts.spam },
    { value: "trash", label: "Trash", count: counts.trash },
  ];

  const navigateToStatus = (status: string) => {
    const params = new URLSearchParams();
    if (status !== "all") params.set("status", status);
    router.push(`/comments${params.toString() ? `?${params}` : ""}`);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === comments.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(comments.map((c) => c.id));
    }
  };

  const handleStatusChange = (id: string, status: "approved" | "spam" | "trash") => {
    startTransition(async () => {
      await updateCommentStatus(id, status);
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      await deleteComment(id);
    });
  };

  const handleBulkAction = () => {
    if (!bulkAction || selectedIds.length === 0) return;
    startTransition(async () => {
      await bulkUpdateComments(selectedIds, bulkAction);
      setSelectedIds([]);
      setBulkAction("");
    });
  };

  return (
    <div className={`space-y-4 ${isPending ? "opacity-60 pointer-events-none" : ""}`}>
      {/* Tab filters */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <Button
            key={tab.value}
            variant={currentStatus === tab.value ? "default" : "outline"}
            size="sm"
            onClick={() => navigateToStatus(tab.value)}
          >
            {tab.label} ({tab.count})
          </Button>
        ))}
      </div>

      {/* Bulk actions */}
      {selectedIds.length > 0 && (
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">
            {selectedIds.length} selected
          </span>
          <Select value={bulkAction} onValueChange={setBulkAction}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Bulk action..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="approved">Approve All</SelectItem>
              <SelectItem value="spam">Spam All</SelectItem>
              <SelectItem value="trash">Trash All</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" onClick={handleBulkAction} disabled={!bulkAction}>
            Apply
          </Button>
        </div>
      )}

      {/* Comments table */}
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={
                    comments.length > 0 && selectedIds.length === comments.length
                  }
                  onCheckedChange={toggleSelectAll}
                />
              </TableHead>
              <TableHead>Comment</TableHead>
              <TableHead>Author</TableHead>
              <TableHead>Post</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {comments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  No comments found.
                </TableCell>
              </TableRow>
            ) : (
              comments.map((comment) => (
                <TableRow key={comment.id}>
                  <TableCell>
                    <Checkbox
                      checked={selectedIds.includes(comment.id)}
                      onCheckedChange={() => toggleSelect(comment.id)}
                    />
                  </TableCell>
                  <TableCell className="max-w-[200px]">
                    <p className="text-sm truncate">{comment.body.slice(0, 100)}</p>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">
                      <p>{comment.authorName || "Anonymous"}</p>
                      {comment.authorEmail && (
                        <p className="text-xs text-muted-foreground">
                          {comment.authorEmail}
                        </p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/posts/${comment.postId}/edit`}
                      className="text-sm hover:underline"
                    >
                      {comment.postTitle}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="secondary"
                      className={statusColors[comment.status] || ""}
                    >
                      {comment.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {new Date(comment.createdAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      {comment.status !== "approved" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleStatusChange(comment.id, "approved")}
                        >
                          Approve
                        </Button>
                      )}
                      {comment.status !== "spam" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleStatusChange(comment.id, "spam")}
                        >
                          Spam
                        </Button>
                      )}
                      {comment.status !== "trash" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleStatusChange(comment.id, "trash")}
                        >
                          Trash
                        </Button>
                      )}
                      {comment.status === "trash" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive"
                          onClick={() => handleDelete(comment.id)}
                        >
                          Delete
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={currentPage <= 1}
            onClick={() => {
              const params = new URLSearchParams();
              if (currentStatus !== "all") params.set("status", currentStatus);
              params.set("page", String(currentPage - 1));
              router.push(`/comments?${params}`);
            }}
          >
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {currentPage} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={currentPage >= totalPages}
            onClick={() => {
              const params = new URLSearchParams();
              if (currentStatus !== "all") params.set("status", currentStatus);
              params.set("page", String(currentPage + 1));
              router.push(`/comments?${params}`);
            }}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
