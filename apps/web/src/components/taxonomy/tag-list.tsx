"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";

interface Term {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
}

interface TagListProps {
  terms: Term[];
  onAdd: (name: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function TagList({ terms, onAdd, onDelete }: TagListProps) {
  const [newName, setNewName] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    setIsAdding(true);
    await onAdd(newName.trim());
    setNewName("");
    setIsAdding(false);
  };

  return (
    <div className="space-y-4">
      {/* Add Tag form */}
      <div className="flex items-center gap-2">
        <Input
          placeholder="Tag name"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          className="flex-1"
          onKeyDown={(e) => {
            if (e.key === "Enter") handleAdd();
          }}
        />
        <Button onClick={handleAdd} disabled={isAdding || !newName.trim()}>
          {isAdding ? "Adding..." : "Add Tag"}
        </Button>
      </div>

      {/* Tags Grid */}
      <div className="rounded-lg border p-4">
        {terms.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground">
            No tags yet. Add one above.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {terms.map((term) => (
              <Badge
                key={term.id}
                variant="secondary"
                className="gap-1 pl-3 pr-1 py-1"
              >
                {term.name}
                <button
                  onClick={() => onDelete(term.id)}
                  className="ml-1 rounded-full hover:bg-muted-foreground/20 p-0.5"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
