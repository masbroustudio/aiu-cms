"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { restoreRevision } from "../../actions";

interface RestoreRevisionButtonProps {
  postId: string;
  revisionId: string;
}

export function RestoreRevisionButton({
  postId,
  revisionId,
}: RestoreRevisionButtonProps) {
  const [isPending, startTransition] = useTransition();

  const handleRestore = () => {
    startTransition(async () => {
      await restoreRevision(postId, revisionId);
    });
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleRestore}
      disabled={isPending}
    >
      {isPending ? "Restoring..." : "Restore"}
    </Button>
  );
}
