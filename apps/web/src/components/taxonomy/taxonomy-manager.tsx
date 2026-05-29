"use client";

import { useTransition } from "react";
import { CategoryTree } from "./category-tree";
import { TagList } from "./tag-list";
import { createTerm, updateTerm, deleteTerm } from "@/app/(admin)/taxonomies/actions";

interface Term {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
}

interface TaxonomyManagerProps {
  taxonomySlug: string;
  terms: Term[];
  hierarchical: boolean;
}

export function TaxonomyManager({
  taxonomySlug,
  terms,
  hierarchical,
}: TaxonomyManagerProps) {
  const [isPending, startTransition] = useTransition();

  const handleAdd = async (name: string, parentId?: string) => {
    startTransition(async () => {
      await createTerm({ taxonomySlug, name, parentId });
    });
  };

  const handleEdit = async (id: string, name: string) => {
    startTransition(async () => {
      await updateTerm(id, { name });
    });
  };

  const handleDelete = async (id: string) => {
    startTransition(async () => {
      await deleteTerm(id);
    });
  };

  if (hierarchical) {
    return (
      <div className={isPending ? "opacity-60 pointer-events-none" : ""}>
        <CategoryTree
          terms={terms}
          onAdd={handleAdd}
          onEdit={handleEdit}
          onDelete={handleDelete}
        />
      </div>
    );
  }

  return (
    <div className={isPending ? "opacity-60 pointer-events-none" : ""}>
      <TagList
        terms={terms}
        onAdd={(name) => handleAdd(name)}
        onDelete={handleDelete}
      />
    </div>
  );
}
