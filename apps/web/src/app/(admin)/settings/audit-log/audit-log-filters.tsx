"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface AuditLogFiltersProps {
  actions: string[];
  currentAction?: string;
  currentFrom?: string;
  currentTo?: string;
}

export function AuditLogFilters({
  actions,
  currentAction,
  currentFrom,
  currentTo,
}: AuditLogFiltersProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const updateParams = useCallback(
    (key: string, value: string | undefined) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
      params.delete("page");
      router.push(`/settings/audit-log?${params.toString()}`);
    },
    [router, searchParams]
  );

  const clearFilters = useCallback(() => {
    router.push("/settings/audit-log");
  }, [router]);

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="space-y-1">
        <label className="text-xs font-medium text-muted-foreground">
          Action
        </label>
        <Select
          value={currentAction || "all"}
          onValueChange={(value) =>
            updateParams("action", value === "all" ? undefined : value)
          }
        >
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="All actions" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All actions</SelectItem>
            {actions.map((action) => (
              <SelectItem key={action} value={action}>
                {action}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <label className="text-xs font-medium text-muted-foreground">
          From
        </label>
        <Input
          type="date"
          className="w-[160px]"
          value={currentFrom || ""}
          onChange={(e) => updateParams("from", e.target.value || undefined)}
        />
      </div>

      <div className="space-y-1">
        <label className="text-xs font-medium text-muted-foreground">
          To
        </label>
        <Input
          type="date"
          className="w-[160px]"
          value={currentTo || ""}
          onChange={(e) => updateParams("to", e.target.value || undefined)}
        />
      </div>

      {(currentAction || currentFrom || currentTo) && (
        <Button variant="ghost" size="sm" onClick={clearFilters}>
          Clear
        </Button>
      )}
    </div>
  );
}
