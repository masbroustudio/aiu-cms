"use client";

import { useState, useTransition } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { X } from "lucide-react";
import { createTerm } from "@/app/(admin)/taxonomies/actions";

interface Term {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
}

interface TermSelectorProps {
  categories: Term[];
  tags: Term[];
  selectedTermIds: string[];
  onTermsChange: (termIds: string[]) => void;
}

export function TermSelector({
  categories,
  tags,
  selectedTermIds,
  onTermsChange,
}: TermSelectorProps) {
  const [newTag, setNewTag] = useState("");
  const [isPending, startTransition] = useTransition();

  const topLevelCategories = categories.filter((c) => !c.parentId);
  const getChildren = (parentId: string) =>
    categories.filter((c) => c.parentId === parentId);

  const toggleTerm = (termId: string) => {
    if (selectedTermIds.includes(termId)) {
      onTermsChange(selectedTermIds.filter((id) => id !== termId));
    } else {
      onTermsChange([...selectedTermIds, termId]);
    }
  };

  const selectedTags = tags.filter((t) => selectedTermIds.includes(t.id));

  const handleAddTag = async () => {
    if (!newTag.trim()) return;
    const existingTag = tags.find(
      (t) => t.name.toLowerCase() === newTag.trim().toLowerCase()
    );
    if (existingTag) {
      if (!selectedTermIds.includes(existingTag.id)) {
        onTermsChange([...selectedTermIds, existingTag.id]);
      }
      setNewTag("");
      return;
    }

    startTransition(async () => {
      const result = await createTerm({ taxonomySlug: "tag", name: newTag.trim() });
      if ("id" in result) {
        onTermsChange([...selectedTermIds, result.id]);
      }
      setNewTag("");
    });
  };

  const renderCategory = (term: Term, depth: number) => {
    const children = getChildren(term.id);
    return (
      <div key={term.id}>
        <div
          className="flex items-center gap-2 py-0.5"
          style={{ paddingLeft: `${depth * 16}px` }}
        >
          <Checkbox
            id={`cat-${term.id}`}
            checked={selectedTermIds.includes(term.id)}
            onCheckedChange={() => toggleTerm(term.id)}
          />
          <Label
            htmlFor={`cat-${term.id}`}
            className="text-sm font-normal cursor-pointer"
          >
            {term.name}
          </Label>
        </div>
        {children.map((child) => renderCategory(child, depth + 1))}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Categories */}
      <div className="space-y-2">
        <span className="text-sm font-medium">Categories</span>
        <div className="max-h-40 overflow-y-auto rounded border p-2">
          {categories.length === 0 ? (
            <p className="text-xs text-muted-foreground">No categories</p>
          ) : (
            topLevelCategories.map((cat) => renderCategory(cat, 0))
          )}
        </div>
      </div>

      {/* Tags */}
      <div className="space-y-2">
        <span className="text-sm font-medium">Tags</span>
        {selectedTags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {selectedTags.map((tag) => (
              <Badge key={tag.id} variant="secondary" className="gap-1 pr-1">
                {tag.name}
                <button
                  onClick={() => toggleTerm(tag.id)}
                  className="rounded-full hover:bg-muted-foreground/20 p-0.5"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}
        <div className="flex gap-1">
          <Input
            placeholder="Add tag..."
            value={newTag}
            onChange={(e) => setNewTag(e.target.value)}
            className="h-8 text-sm"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddTag();
              }
            }}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={handleAddTag}
            disabled={isPending || !newTag.trim()}
          >
            Add
          </Button>
        </div>
      </div>
    </div>
  );
}
