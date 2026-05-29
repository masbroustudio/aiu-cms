"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { AuditLogEntry } from "./actions";

interface AuditLogTableProps {
  entries: AuditLogEntry[];
  page: number;
  totalPages: number;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString();
}

function actionBadgeVariant(action: string): "default" | "secondary" | "destructive" | "outline" {
  if (action.includes("delete") || action.includes("trash")) return "destructive";
  if (action.includes("create") || action.includes("upload")) return "default";
  return "secondary";
}

export function AuditLogTable({ entries, page, totalPages }: AuditLogTableProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [selectedEntry, setSelectedEntry] = useState<AuditLogEntry | null>(null);

  function goToPage(newPage: number) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(newPage));
    router.push(`/settings/audit-log?${params.toString()}`);
  }

  return (
    <>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Timestamp</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Actor</TableHead>
              <TableHead>Target</TableHead>
              <TableHead>IP</TableHead>
              <TableHead className="w-[80px]">Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                  No audit log entries found.
                </TableCell>
              </TableRow>
            ) : (
              entries.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="text-xs whitespace-nowrap">
                    {formatDate(entry.createdAt)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={actionBadgeVariant(entry.action)}>
                      {entry.action}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs font-mono truncate max-w-[120px]">
                    {entry.actorId ? entry.actorId.slice(0, 8) + "..." : "-"}
                  </TableCell>
                  <TableCell className="text-xs">
                    {entry.targetType && (
                      <span className="text-muted-foreground">
                        {entry.targetType}
                        {entry.targetId && `: ${entry.targetId.slice(0, 8)}...`}
                      </span>
                    )}
                    {!entry.targetType && "-"}
                  </TableCell>
                  <TableCell className="text-xs font-mono">
                    {entry.ip || "-"}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedEntry(entry)}
                    >
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-4">
          <p className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => goToPage(page - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => goToPage(page + 1)}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Detail Dialog */}
      <Dialog open={!!selectedEntry} onOpenChange={() => setSelectedEntry(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Audit Log Detail</DialogTitle>
          </DialogHeader>
          {selectedEntry && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-[100px_1fr] gap-2">
                <span className="font-medium text-muted-foreground">ID</span>
                <span className="font-mono text-xs break-all">{selectedEntry.id}</span>
              </div>
              <div className="grid grid-cols-[100px_1fr] gap-2">
                <span className="font-medium text-muted-foreground">Action</span>
                <Badge variant={actionBadgeVariant(selectedEntry.action)}>
                  {selectedEntry.action}
                </Badge>
              </div>
              <div className="grid grid-cols-[100px_1fr] gap-2">
                <span className="font-medium text-muted-foreground">Timestamp</span>
                <span>{formatDate(selectedEntry.createdAt)}</span>
              </div>
              <div className="grid grid-cols-[100px_1fr] gap-2">
                <span className="font-medium text-muted-foreground">Actor ID</span>
                <span className="font-mono text-xs break-all">
                  {selectedEntry.actorId || "-"}
                </span>
              </div>
              <div className="grid grid-cols-[100px_1fr] gap-2">
                <span className="font-medium text-muted-foreground">Target</span>
                <span>
                  {selectedEntry.targetType || "-"}
                  {selectedEntry.targetId && (
                    <span className="font-mono text-xs ml-1">
                      ({selectedEntry.targetId})
                    </span>
                  )}
                </span>
              </div>
              <div className="grid grid-cols-[100px_1fr] gap-2">
                <span className="font-medium text-muted-foreground">IP</span>
                <span className="font-mono text-xs">{selectedEntry.ip || "-"}</span>
              </div>
              <div className="grid grid-cols-[100px_1fr] gap-2">
                <span className="font-medium text-muted-foreground">User Agent</span>
                <span className="text-xs break-all">
                  {selectedEntry.userAgent || "-"}
                </span>
              </div>
              <div>
                <span className="font-medium text-muted-foreground block mb-1">
                  Metadata
                </span>
                <pre className="rounded bg-muted p-3 text-xs overflow-auto max-h-[200px]">
                  {selectedEntry.metadata
                    ? JSON.stringify(selectedEntry.metadata, null, 2)
                    : "null"}
                </pre>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
