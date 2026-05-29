"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Pencil, Trash2, Check, X } from "lucide-react";

interface Term {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
}

interface CategoryTreeProps {
  terms: Term[];
  onAdd: (name: string, parentId?: string) => Promise<void>;
  onEdit: (id: string, name: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export function CategoryTree({ terms, onAdd, onEdit, onDelete }: CategoryTreeProps) {
  const [newName, setNewName] = useState("");
  const [newParentId, setNewParentId] = useState<string>("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  const topLevel = terms.filter((t) => !t.parentId);
  const getChildren = (parentId: string) =>
    terms.filter((t) => t.parentId === parentId);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    setIsAdding(true);
    await onAdd(newName.trim(), newParentId || undefined);
    setNewName("");
    setNewParentId("");
    setIsAdding(false);
  };

  const handleEdit = async (id: string) => {
    if (!editName.trim()) return;
    await onEdit(id, editName.trim());
    setEditingId(null);
    setEditName("");
  };

  const renderTerm = (term: Term, depth: number) => {
    const children = getChildren(term.id);
    const isEditing = editingId === term.id;

    return (
      <div key={term.id}>
        <div
          className="flex items-center gap-2 rounded px-2 py-1.5 hover:bg-muted"
          style={{ paddingLeft: `${depth * 24 + 8}px` }}
        >
          {isEditing ? (
            <>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="h-7 flex-1"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleEdit(term.id);
                  if (e.key === "Escape") setEditingId(null);
                }}
              />
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => handleEdit(term.id)}
              >
                <Check className="h-3 w-3" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setEditingId(null)}
              >
                <X className="h-3 w-3" />
              </Button>
            </>
          ) : (
            <>
              <span className="flex-1 text-sm">{term.name}</span>
              <span className="text-xs text-muted-foreground">{term.slug}</span>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => {
                  setEditingId(term.id);
                  setEditName(term.name);
                }}
              >
                <Pencil className="h-3 w-3" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-destructive"
                onClick={() => onDelete(term.id)}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </>
          )}
        </div>
        {children.map((child) => renderTerm(child, depth + 1))}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Add Category form */}
      <div className="flex items-end gap-2">
        <div className="flex-1 space-y-1">
          <Input
            placeholder="Category name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleAdd();
            }}
          />
        </div>
        <Select value={newParentId} onValueChange={setNewParentId}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Parent (none)" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No parent</SelectItem>
            {terms.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={handleAdd} disabled={isAdding || !newName.trim()}>
          {isAdding ? "Adding..." : "Add"}
        </Button>
      </div>

      {/* Tree */}
      <div className="rounded-lg border">
        {terms.length === 0 ? (
          <p className="p-4 text-center text-sm text-muted-foreground">
            No categories yet. Add one above.
          </p>
        ) : (
          <div className="p-2">
            {topLevel.map((term) => renderTerm(term, 0))}
          </div>
        )}
      </div>
    </div>
  );
}
