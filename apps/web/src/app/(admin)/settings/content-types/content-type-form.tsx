"use client";

import { useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { FieldBuilder } from "./field-builder";
import { createContentType, updateContentType } from "./actions";
import type { FieldDefinition } from "./actions";
import { slugify } from "@/lib/slugify";

interface ContentTypeData {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  fields: FieldDefinition[];
  icon: string | null;
}

interface ContentTypeFormProps {
  contentType?: ContentTypeData;
}

export function ContentTypeForm({ contentType }: ContentTypeFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [name, setName] = useState(contentType?.name || "");
  const [slug, setSlug] = useState(contentType?.slug || "");
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [description, setDescription] = useState(contentType?.description || "");
  const [icon, setIcon] = useState(contentType?.icon || "");
  const [fields, setFields] = useState<FieldDefinition[]>(
    contentType?.fields || []
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slugManuallyEdited && !contentType) {
      setSlug(slugify(name));
    }
  }, [name, slugManuallyEdited, contentType]);

  const handleSlugChange = (value: string) => {
    setSlugManuallyEdited(true);
    setSlug(value);
  };

  const handleSubmit = () => {
    if (!name.trim() || !slug.trim()) return;
    setError(null);

    startTransition(async () => {
      if (contentType) {
        const result = await updateContentType(contentType.id, {
          name,
          slug,
          description: description || undefined,
          fields,
          icon: icon || undefined,
        });
        if ("error" in result) {
          setError(result.error);
        } else {
          router.push("/settings/content-types");
        }
      } else {
        const result = await createContentType({
          name,
          slug,
          description: description || undefined,
          fields,
          icon: icon || undefined,
        });
        if ("error" in result) {
          setError(result.error);
        } else {
          router.push("/settings/content-types");
        }
      }
    });
  };

  return (
    <div className="max-w-2xl space-y-6">
      {error && (
        <div className="rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="ct-name">Name</Label>
          <Input
            id="ct-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Product, Event, Recipe"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="ct-slug">Slug</Label>
          <Input
            id="ct-slug"
            value={slug}
            onChange={(e) => handleSlugChange(e.target.value)}
            placeholder="auto-generated-from-name"
          />
          <p className="text-xs text-muted-foreground">
            URL-friendly identifier. Auto-generated from name.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="ct-description">Description</Label>
          <Textarea
            id="ct-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe this content type..."
            rows={3}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="ct-icon">Icon (Lucide icon name)</Label>
          <Input
            id="ct-icon"
            value={icon}
            onChange={(e) => setIcon(e.target.value)}
            placeholder="e.g. file-text, shopping-bag, calendar"
          />
          <p className="text-xs text-muted-foreground">
            Enter a Lucide icon name to display in navigation.
          </p>
        </div>
      </div>

      <Separator />

      <FieldBuilder fields={fields} onChange={setFields} />

      <Separator />

      <div className="flex gap-3">
        <Button onClick={handleSubmit} disabled={isPending || !name.trim() || !slug.trim()}>
          {isPending
            ? "Saving..."
            : contentType
              ? "Update Content Type"
              : "Create Content Type"}
        </Button>
        <Button
          variant="outline"
          onClick={() => router.push("/settings/content-types")}
          disabled={isPending}
        >
          Cancel
        </Button>
      </div>
    </div>
  );
}
