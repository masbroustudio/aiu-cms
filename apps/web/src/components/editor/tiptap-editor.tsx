"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import { useImperativeHandle, forwardRef } from "react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import Underline from "@tiptap/extension-underline";
import Placeholder from "@tiptap/extension-placeholder";
import type { JSONContent } from "@tiptap/react";
import { generateHTML } from "@tiptap/html";
import { EditorToolbar } from "./editor-toolbar";
import { SlashCommand } from "./slash-command";

const extensions = [
  StarterKit,
  Link.configure({ openOnClick: false }),
  Image,
  Table.configure({ resizable: true }),
  TableRow,
  TableCell,
  TableHeader,
  Underline,
  Placeholder.configure({
    placeholder: "Start writing or type '/' for commands...",
  }),
];

export interface TiptapEditorHandle {
  insertImage: (src: string, alt?: string) => void;
}

interface TiptapEditorProps {
  content?: JSONContent;
  onChange?: (json: JSONContent, html: string) => void;
  editable?: boolean;
  onImageInsert?: () => void;
}

export const TiptapEditor = forwardRef<TiptapEditorHandle, TiptapEditorProps>(
  function TiptapEditor({ content, onChange, editable = true, onImageInsert }, ref) {
    const editor = useEditor({
      extensions,
      content: content || undefined,
      editable,
      onUpdate: ({ editor: ed }) => {
        if (onChange) {
          const json = ed.getJSON();
          const html = generateHTML(json, extensions);
          onChange(json, html);
        }
      },
    });

    useImperativeHandle(ref, () => ({
      insertImage(src: string, alt?: string) {
        if (editor) {
          editor.chain().focus().setImage({ src, alt: alt || "" }).run();
        }
      },
    }));

    return (
      <div className="relative rounded-md border">
        <EditorToolbar editor={editor} onImageInsert={onImageInsert} />
        <div className="relative">
          <EditorContent
            editor={editor}
            className="prose prose-sm max-w-none p-4 focus-within:outline-none [&_.ProseMirror]:min-h-[300px] [&_.ProseMirror]:outline-none [&_.ProseMirror_p.is-editor-empty:first-child::before]:text-muted-foreground [&_.ProseMirror_p.is-editor-empty:first-child::before]:content-[attr(data-placeholder)] [&_.ProseMirror_p.is-editor-empty:first-child::before]:float-left [&_.ProseMirror_p.is-editor-empty:first-child::before]:h-0 [&_.ProseMirror_p.is-editor-empty:first-child::before]:pointer-events-none"
          />
          <SlashCommand editor={editor} />
        </div>
      </div>
    );
  }
);
