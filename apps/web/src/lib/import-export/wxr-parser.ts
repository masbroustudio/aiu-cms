import { XMLParser } from "fast-xml-parser";

export interface WxrPost {
  title: string;
  slug: string;
  content: string;
  status: string;
  type: string;
  publishedAt: string | null;
  categories: string[];
  tags: string[];
}

export interface WxrImportResult {
  posts: WxrPost[];
  errors: string[];
}

const WP_STATUS_MAP: Record<string, string> = {
  publish: "published",
  draft: "draft",
  private: "draft",
  pending: "review",
  trash: "trash",
  future: "scheduled",
  inherit: "draft",
};

const WP_TYPE_MAP: Record<string, string> = {
  post: "post",
  page: "page",
  attachment: "custom",
  nav_menu_item: "custom",
};

function extractSlugFromLink(link: string): string {
  try {
    const url = new URL(link);
    const path = url.pathname.replace(/\/$/, "");
    const parts = path.split("/").filter(Boolean);
    return parts[parts.length - 1] || "";
  } catch {
    return "";
  }
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function ensureArray<T>(val: T | T[] | undefined): T[] {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  return [val];
}

export function parseWxr(xmlContent: string): WxrImportResult {
  const errors: string[] = [];

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    textNodeName: "#text",
    isArray: (name) => {
      return name === "item" || name === "category" || name === "wp:tag";
    },
  });

  let parsed;
  try {
    parsed = parser.parse(xmlContent);
  } catch (e) {
    return { posts: [], errors: [`Failed to parse XML: ${e instanceof Error ? e.message : "unknown error"}`] };
  }

  const channel = parsed?.rss?.channel;
  if (!channel) {
    return { posts: [], errors: ["Invalid WXR: missing rss > channel structure"] };
  }

  const items = ensureArray(channel.item);
  const posts: WxrPost[] = [];

  for (const item of items) {
    try {
      const title = item.title || "Untitled";
      const wpPostType = item["wp:post_type"] || "post";
      const mappedType = WP_TYPE_MAP[wpPostType] || "custom";

      // Skip attachments and nav menu items
      if (wpPostType === "attachment" || wpPostType === "nav_menu_item") {
        continue;
      }

      const content = item["content:encoded"] || "";
      const wpStatus = item["wp:status"] || "draft";
      const mappedStatus = WP_STATUS_MAP[wpStatus] || "draft";

      const wpPostDate = item["wp:post_date"] || null;
      let publishedAt: string | null = null;
      if (wpPostDate && wpPostDate !== "0000-00-00 00:00:00") {
        publishedAt = new Date(wpPostDate).toISOString();
      }

      // Extract slug from wp:post_name or link
      let slug = item["wp:post_name"] || "";
      if (!slug) {
        const link = item.link || "";
        slug = extractSlugFromLink(link);
      }
      if (!slug) {
        slug = slugify(title);
      }

      // Extract categories and tags
      const categories: string[] = [];
      const tags: string[] = [];
      const cats = ensureArray(item.category);
      for (const cat of cats) {
        if (typeof cat === "string") {
          categories.push(cat);
        } else if (cat && typeof cat === "object") {
          const domain = cat["@_domain"] || "";
          const name = cat["#text"] || cat["@_nicename"] || "";
          if (!name) continue;
          if (domain === "category") {
            categories.push(name);
          } else if (domain === "post_tag") {
            tags.push(name);
          }
        }
      }

      posts.push({
        title,
        slug,
        content,
        status: mappedStatus,
        type: mappedType,
        publishedAt,
        categories,
        tags,
      });
    } catch (e) {
      errors.push(`Failed to parse item: ${e instanceof Error ? e.message : "unknown error"}`);
    }
  }

  return { posts, errors };
}
