"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import type { JSONContent } from "@tiptap/core";
import { TiptapEditor, type TiptapEditorHandle } from "@/components/editor/tiptap-editor";
import { useAutosave } from "@/components/editor/use-autosave";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Separator } from "@/components/ui/separator";
import { StatusBadge } from "./status-badge";
import { MediaPickerDialog } from "@/components/media/media-picker-dialog";
import { TermSelector } from "@/components/taxonomy/term-selector";
import { CustomFieldsForm } from "./custom-fields-form";
import {
  createPost,
  updatePost,
  publishPost,
  schedulePost,
} from "../actions";
import { slugify } from "@/lib/slugify";
import { getMediaUrl } from "@/lib/s3";
import Link from "next/link";
import type { FieldDefinition } from "@/app/(admin)/settings/content-types/actions";

interface PostData {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  contentJson: JSONContent | null;
  status: string;
  seo: { metaTitle?: string; metaDescription?: string; ogImage?: string } | null;
  featuredMediaId: string | null;
  termIds?: string[];
}

interface TermData {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
}

interface PostFormProps {
  post?: PostData;
  type: "post" | "page";
  categories?: TermData[];
  tags?: TermData[];
  contentType?: {
    id: string;
    name: string;
    fields: FieldDefinition[];
  };
}

export function PostForm({ post, type, categories = [], tags = [], contentType }: PostFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const editorRef = useRef<TiptapEditorHandle>(null);

  const [title, setTitle] = useState(post?.title || "");
  const [slug, setSlug] = useState(post?.slug || "");
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [excerpt, setExcerpt] = useState(post?.excerpt || "");
  const [contentJson, setContentJson] = useState<JSONContent | undefined>(
    post?.contentJson || undefined
  );
  const [seoTitle, setSeoTitle] = useState(post?.seo?.metaTitle || "");
  const [seoDescription, setSeoDescription] = useState(
    post?.seo?.metaDescription || ""
  );
  const [seoOgImage, setSeoOgImage] = useState(post?.seo?.ogImage || "");
  const [scheduledDate, setScheduledDate] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Featured image state
  const [featuredMediaId, setFeaturedMediaId] = useState<string | null>(
    post?.featuredMediaId || null
  );
  const [featuredMediaUrl, setFeaturedMediaUrl] = useState<string | null>(null);
  const [featuredPickerOpen, setFeaturedPickerOpen] = useState(false);

  // Editor image picker state
  const [editorPickerOpen, setEditorPickerOpen] = useState(false);

  // Term selection state
  const [termIds, setTermIds] = useState<string[]>(post?.termIds || []);

  // Custom fields state
  const [customFields, setCustomFields] = useState<Record<string, unknown>>(() => {
    if (post?.contentJson && typeof post.contentJson === "object" && "customFields" in (post.contentJson as object)) {
      return ((post.contentJson as Record<string, unknown>).customFields as Record<string, unknown>) || {};
    }
    return {};
  });
  const { isSaving, lastSaved } = useAutosave({
    postId: post?.id || null,
    contentJson,
    title,
  });

  // Auto-generate slug from title
  useEffect(() => {
    if (!slugManuallyEdited && !post) {
      setSlug(slugify(title));
    }
  }, [title, slugManuallyEdited, post]);

  const handleSlugChange = (value: string) => {
    setSlugManuallyEdited(true);
    setSlug(value);
  };

  const handleEditorChange = (json: JSONContent) => {
    setContentJson(json);
  };

  const getSeoData = () => {
    if (!seoTitle && !seoDescription && !seoOgImage) return undefined;
    return {
      metaTitle: seoTitle || undefined,
      metaDescription: seoDescription || undefined,
      ogImage: seoOgImage || undefined,
    };
  };

  const getContentJsonWithCustomFields = () => {
    if (contentType && Object.keys(customFields).length > 0) {
      return { ...(contentJson || {}), customFields };
    }
    return contentJson;
  };

  const handleSaveDraft = () => {
    setError(null);
    startTransition(async () => {
      if (post) {
        const result = await updatePost(post.id, {
          title,
          slug,
          excerpt: excerpt || undefined,
          contentJson: getContentJsonWithCustomFields(),
          seo: getSeoData(),
          featuredMediaId: featuredMediaId || undefined,
          termIds,
          customFields: contentType ? customFields : undefined,
        });
        if ("error" in result) {
          setError(result.error);
        }
      } else {
        const result = await createPost({
          title,
          type,
          excerpt: excerpt || undefined,
          contentJson: getContentJsonWithCustomFields(),
          seo: getSeoData(),
          featuredMediaId: featuredMediaId || undefined,
          termIds,
          customFields: contentType ? customFields : undefined,
        });
        if ("error" in result) {
          setError(result.error);
        } else {
          router.push(`/posts/${result.id}/edit`);
        }
      }
    });
  };

  const handlePublish = () => {
    setError(null);
    startTransition(async () => {
      if (post) {
        // Save changes first, then publish
        const updateResult = await updatePost(post.id, {
          title,
          slug,
          excerpt: excerpt || undefined,
          contentJson: getContentJsonWithCustomFields(),
          seo: getSeoData(),
          featuredMediaId: featuredMediaId || undefined,
          termIds,
          customFields: contentType ? customFields : undefined,
        });
        if ("error" in updateResult) {
          setError(updateResult.error);
          return;
        }
        const result = await publishPost(post.id);
        if ("error" in result) {
          setError(result.error);
        }
      } else {
        // Create first, then publish
        const createResult = await createPost({
          title,
          type,
          excerpt: excerpt || undefined,
          contentJson: getContentJsonWithCustomFields(),
          seo: getSeoData(),
          featuredMediaId: featuredMediaId || undefined,
          termIds,
          customFields: contentType ? customFields : undefined,
        });
        if ("error" in createResult) {
          setError(createResult.error);
          return;
        }
        const pubResult = await publishPost(createResult.id);
        if ("error" in pubResult) {
          setError(pubResult.error);
        } else {
          router.push(`/posts/${createResult.id}/edit`);
        }
      }
    });
  };

  const handleSchedule = () => {
    if (!scheduledDate || !post) return;
    setError(null);
    startTransition(async () => {
      const result = await schedulePost(post.id, scheduledDate);
      if ("error" in result) {
        setError(result.error);
      }
    });
  };

  const handleFeaturedImageSelect = (media: {
    id: string;
    storageKey: string;
    url: string;
  }) => {
    setFeaturedMediaId(media.id);
    setFeaturedMediaUrl(media.url);
  };

  const handleEditorImageSelect = (media: {
    id: string;
    storageKey: string;
    url: string;
  }) => {
    editorRef.current?.insertImage(media.url);
  };

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      {/* Main content area */}
      <div className="flex-1 space-y-4">
        <div className="space-y-2">
          <Input
            placeholder={type === "page" ? "Page title" : "Post title"}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="text-2xl font-bold h-12 border-0 shadow-none px-0 focus-visible:ring-0"
          />
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>Slug:</span>
            <Input
              value={slug}
              onChange={(e) => handleSlugChange(e.target.value)}
              className="h-7 text-sm max-w-md"
            />
          </div>
        </div>

        <TiptapEditor
          ref={editorRef}
          content={contentJson}
          onChange={(json) => handleEditorChange(json)}
          editable={true}
          onImageInsert={() => setEditorPickerOpen(true)}
        />

        <div className="space-y-2">
          <Label htmlFor="excerpt">Excerpt</Label>
          <Textarea
            id="excerpt"
            placeholder="Write a short summary..."
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            rows={3}
          />
        </div>

        {contentType && contentType.fields.length > 0 && (
          <div className="rounded-lg border p-4">
            <CustomFieldsForm
              fields={contentType.fields}
              values={customFields}
              onChange={setCustomFields}
            />
          </div>
        )}
      </div>

      {/* Sidebar */}
      <div className="w-full lg:w-80 space-y-4">
        {/* Status and Actions */}
        <div className="rounded-lg border p-4 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Status</span>
            {post && <StatusBadge status={post.status} />}
            {!post && <StatusBadge status="draft" />}
          </div>

          {isSaving && (
            <p className="text-xs text-muted-foreground">Saving...</p>
          )}
          {!isSaving && lastSaved && (
            <p className="text-xs text-muted-foreground">
              Last saved: {lastSaved.toLocaleTimeString()}
            </p>
          )}

          {error && (
            <p className="text-sm text-destructive">{error}</p>
          )}

          <div className="flex flex-col gap-2">
            <Button
              variant="outline"
              onClick={handleSaveDraft}
              disabled={isPending || !title}
            >
              {isPending ? "Saving..." : "Save Draft"}
            </Button>
            <Button onClick={handlePublish} disabled={isPending || !title}>
              {isPending ? "Publishing..." : "Publish"}
            </Button>
          </div>

          {post && (
            <>
              <Separator />
              <div className="space-y-2">
                <Label htmlFor="schedule">Schedule for</Label>
                <Input
                  id="schedule"
                  type="datetime-local"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSchedule}
                  disabled={isPending || !scheduledDate}
                  className="w-full"
                >
                  Schedule
                </Button>
              </div>
            </>
          )}

          {post && (
            <>
              <Separator />
              <Link
                href={`/posts/${post.id}/revisions`}
                className="text-sm text-muted-foreground hover:underline"
              >
                View revision history
              </Link>
            </>
          )}
        </div>

        {/* SEO Panel */}
        <Accordion type="single" collapsible>
          <AccordionItem value="seo" className="rounded-lg border px-4">
            <AccordionTrigger className="text-sm font-medium">
              SEO Settings
            </AccordionTrigger>
            <AccordionContent>
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="seo-title" className="text-xs">
                    Meta Title
                  </Label>
                  <Input
                    id="seo-title"
                    value={seoTitle}
                    onChange={(e) => setSeoTitle(e.target.value)}
                    placeholder="SEO title"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="seo-desc" className="text-xs">
                    Meta Description
                  </Label>
                  <Textarea
                    id="seo-desc"
                    value={seoDescription}
                    onChange={(e) => setSeoDescription(e.target.value)}
                    placeholder="SEO description"
                    rows={3}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="seo-og" className="text-xs">
                    OG Image URL
                  </Label>
                  <Input
                    id="seo-og"
                    value={seoOgImage}
                    onChange={(e) => setSeoOgImage(e.target.value)}
                    placeholder="https://..."
                  />
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>

        {/* Categories & Tags */}
        {(categories.length > 0 || tags.length > 0) && (
          <div className="rounded-lg border p-4 space-y-2">
            <span className="text-sm font-medium">Categories & Tags</span>
            <TermSelector
              categories={categories}
              tags={tags}
              selectedTermIds={termIds}
              onTermsChange={setTermIds}
            />
          </div>
        )}

        {/* Featured Image */}
        <div className="rounded-lg border p-4 space-y-2">
          <span className="text-sm font-medium">Featured Image</span>
          {featuredMediaId && featuredMediaUrl ? (
            <div className="space-y-2">
              <div className="relative aspect-video overflow-hidden rounded border bg-muted">
                <img
                  src={featuredMediaUrl}
                  alt="Featured"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setFeaturedPickerOpen(true)}
                >
                  Change
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setFeaturedMediaId(null);
                    setFeaturedMediaUrl(null);
                  }}
                >
                  Remove
                </Button>
              </div>
            </div>
          ) : (
            <div className="rounded border border-dashed p-4 text-center text-sm text-muted-foreground">
              <p>No image selected</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() => setFeaturedPickerOpen(true)}
              >
                Select Image
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Media Picker Dialogs */}
      <MediaPickerDialog
        open={featuredPickerOpen}
        onOpenChange={setFeaturedPickerOpen}
        onSelect={handleFeaturedImageSelect}
      />
      <MediaPickerDialog
        open={editorPickerOpen}
        onOpenChange={setEditorPickerOpen}
        onSelect={handleEditorImageSelect}
      />
    </div>
  );
}
