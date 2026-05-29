"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

interface AiLogsFiltersProps {
  skills: { id: string; name: string }[];
  models: { id: string; displayName: string }[];
  currentSkillId?: string;
  currentModelId?: string;
  currentStatus?: string;
  currentFrom?: string;
  currentTo?: string;
}

export function AiLogsFilters({
  skills,
  models,
  currentSkillId,
  currentModelId,
  currentStatus,
  currentFrom,
  currentTo,
}: AiLogsFiltersProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const updateFilter = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
      params.delete("page");
      router.push(`/settings/ai-logs?${params.toString()}`);
    },
    [router, searchParams]
  );

  return (
    <div className="flex flex-wrap gap-3">
      <select
        className="rounded-md border border-input bg-background px-3 py-2 text-sm"
        value={currentSkillId || ""}
        onChange={(e) => updateFilter("skillId", e.target.value)}
      >
        <option value="">All Skills</option>
        {skills.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>

      <select
        className="rounded-md border border-input bg-background px-3 py-2 text-sm"
        value={currentModelId || ""}
        onChange={(e) => updateFilter("modelId", e.target.value)}
      >
        <option value="">All Models</option>
        {models.map((m) => (
          <option key={m.id} value={m.id}>
            {m.displayName}
          </option>
        ))}
      </select>

      <select
        className="rounded-md border border-input bg-background px-3 py-2 text-sm"
        value={currentStatus || ""}
        onChange={(e) => updateFilter("status", e.target.value)}
      >
        <option value="">All Status</option>
        <option value="success">Success</option>
        <option value="error">Error</option>
      </select>

      <input
        type="date"
        className="rounded-md border border-input bg-background px-3 py-2 text-sm"
        value={currentFrom || ""}
        onChange={(e) => updateFilter("from", e.target.value)}
        placeholder="From"
      />

      <input
        type="date"
        className="rounded-md border border-input bg-background px-3 py-2 text-sm"
        value={currentTo || ""}
        onChange={(e) => updateFilter("to", e.target.value)}
        placeholder="To"
      />
    </div>
  );
}

interface AiLogsTableProps {
  entries: {
    id: string;
    skillName: string | null;
    modelName: string | null;
    promptTokens: number;
    completionTokens: number;
    creditsCharged: string;
    latencyMs: number;
    status: string;
    createdAt: string;
  }[];
  page: number;
  totalPages: number;
}

export function AiLogsTable({ entries, page, totalPages }: AiLogsTableProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const goToPage = (p: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", p.toString());
    router.push(`/settings/ai-logs?${params.toString()}`);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-md border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="px-4 py-3 text-left font-medium">Timestamp</th>
              <th className="px-4 py-3 text-left font-medium">Skill</th>
              <th className="px-4 py-3 text-left font-medium">Model</th>
              <th className="px-4 py-3 text-right font-medium">Prompt Tokens</th>
              <th className="px-4 py-3 text-right font-medium">Completion Tokens</th>
              <th className="px-4 py-3 text-right font-medium">Credits</th>
              <th className="px-4 py-3 text-right font-medium">Latency (ms)</th>
              <th className="px-4 py-3 text-left font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                  No AI requests found.
                </td>
              </tr>
            ) : (
              entries.map((entry) => (
                <tr key={entry.id} className="border-b">
                  <td className="px-4 py-3 tabular-nums">
                    {new Date(entry.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">{entry.skillName || "-"}</td>
                  <td className="px-4 py-3">{entry.modelName || "-"}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {entry.promptTokens.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {entry.completionTokens.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {Number(entry.creditsCharged).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {entry.latencyMs.toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                        entry.status === "success"
                          ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                          : "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
                      }`}
                    >
                      {entry.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <button
              className="rounded-md border px-3 py-1.5 text-sm disabled:opacity-50"
              disabled={page <= 1}
              onClick={() => goToPage(page - 1)}
            >
              Previous
            </button>
            <button
              className="rounded-md border px-3 py-1.5 text-sm disabled:opacity-50"
              disabled={page >= totalPages}
              onClick={() => goToPage(page + 1)}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
