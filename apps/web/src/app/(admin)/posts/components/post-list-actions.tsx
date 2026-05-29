"use client";

import { useTransition } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal } from "lucide-react";
import { trashPost, restorePost } from "../actions";

interface PostListActionsProps {
  postId: string;
  status: string;
}

export function PostListActions({ postId, status }: PostListActionsProps) {
  const [isPending, startTransition] = useTransition();

  const handleTrash = () => {
    startTransition(async () => {
      await trashPost(postId);
    });
  };

  const handleRestore = () => {
    startTransition(async () => {
      await restorePost(postId);
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8" disabled={isPending}>
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href={`/posts/${postId}/edit`}>Edit</Link>
        </DropdownMenuItem>
        {status === "published" && (
          <DropdownMenuItem asChild>
            <Link href={`/${postId}`} target="_blank">
              View
            </Link>
          </DropdownMenuItem>
        )}
        {status === "trash" ? (
          <DropdownMenuItem onClick={handleRestore}>Restore</DropdownMenuItem>
        ) : (
          <DropdownMenuItem
            onClick={handleTrash}
            className="text-destructive"
          >
            Trash
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
