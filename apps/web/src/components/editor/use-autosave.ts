"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import type { JSONContent } from "@tiptap/core";
import { autosavePost } from "@/app/(admin)/posts/actions";

interface UseAutosaveOptions {
  postId: string | null;
  contentJson: JSONContent | undefined;
  title: string;
}

interface UseAutosaveReturn {
  isSaving: boolean;
  lastSaved: Date | null;
}

export function useAutosave({
  postId,
  contentJson,
  title,
}: UseAutosaveOptions): UseAutosaveReturn {
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastContentRef = useRef<string>("");
  const lastTitleRef = useRef<string>("");

  const save = useCallback(async () => {
    if (!postId) return;

    const contentStr = JSON.stringify(contentJson);
    if (contentStr === lastContentRef.current && title === lastTitleRef.current) {
      return;
    }

    setIsSaving(true);
    try {
      await autosavePost(postId, {
        title: title !== lastTitleRef.current ? title : undefined,
        contentJson: contentStr !== lastContentRef.current ? contentJson : undefined,
      });
      lastContentRef.current = contentStr;
      lastTitleRef.current = title;
      setLastSaved(new Date());
    } catch {
      // Silently fail on autosave errors
    } finally {
      setIsSaving(false);
    }
  }, [postId, contentJson, title]);

  useEffect(() => {
    if (!postId) return;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(() => {
      save();
    }, 5000);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [postId, contentJson, title, save]);

  return { isSaving, lastSaved };
}
