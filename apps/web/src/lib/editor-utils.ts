import { generateHTML } from "@tiptap/html";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import Underline from "@tiptap/extension-underline";

// Type compatible with TipTap's JSONContent
export type EditorJSONContent = {
  type?: string;
  attrs?: Record<string, unknown>;
  content?: EditorJSONContent[];
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  text?: string;
  [key: string]: unknown;
};

const extensions = [
  StarterKit,
  Link,
  Image,
  Table,
  TableRow,
  TableCell,
  TableHeader,
  Underline,
];

export function contentToHtml(json: EditorJSONContent): string {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return generateHTML(json as any, extensions as any);
}
