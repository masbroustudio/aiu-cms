"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useRef } from "react";

interface PostFiltersProps {
  currentStatus: string;
  currentType: string;
  currentSearch: string;
}

export function PostFilters({ currentStatus, currentType, currentSearch }: PostFiltersProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updateFilter = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === "all" || value === "") {
      params.delete(key);
    } else {
      params.set(key, value);
    }
    params.delete("page");
    router.push(`/posts?${params.toString()}`);
  };

  const handleSearchChange = (value: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      updateFilter("search", value);
    }, 400);
  };

  return (
    <div className="flex gap-3">
      <Input
        type="text"
        placeholder="Search by title..."
        defaultValue={currentSearch}
        onChange={(e) => handleSearchChange(e.target.value)}
        className="w-[200px]"
      />

      <Select
        value={currentStatus}
        onValueChange={(value) => updateFilter("status", value)}
      >
        <SelectTrigger className="w-[150px]">
          <SelectValue placeholder="All Statuses" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Statuses</SelectItem>
          <SelectItem value="draft">Draft</SelectItem>
          <SelectItem value="published">Published</SelectItem>
          <SelectItem value="scheduled">Scheduled</SelectItem>
          <SelectItem value="archived">Archived</SelectItem>
          <SelectItem value="trash">Trash</SelectItem>
        </SelectContent>
      </Select>

      <Select
        value={currentType}
        onValueChange={(value) => updateFilter("type", value)}
      >
        <SelectTrigger className="w-[130px]">
          <SelectValue placeholder="All Types" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Types</SelectItem>
          <SelectItem value="post">Posts</SelectItem>
          <SelectItem value="page">Pages</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}
