"use server";

import { prisma, PostType, PostStatus } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { hasPermission, Permissions } from "@/lib/rbac";
import { revalidatePath } from "next/cache";
import { parseWxr } from "@/lib/import-export/wxr-parser";
import { importMarkdownPost, exportPostToMarkdown } from "@/lib/import-export/markdown";
import { exportJsonBackup, importJsonBackup, type BackupData } from "@/lib/import-export/json-backup";
import { createAuditLog } from "@/lib/audit";

async function requireSettingsPermission() {
  const ctx = await getCurrentWorkspace();
  if (!hasPermission(ctx.permissions, Permissions.SETTINGS_MANAGE)) {
    throw new Error("Unauthorized: settings:manage permission required");
  }
  return ctx;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function importWxr(
  formData: FormData
): Promise<{ imported: number; errors: string[] } | { error: string }> {
  try {
    const ctx = await requireSettingsPermission();
    const file = formData.get("file") as File | null;
    if (!file) return { error: "No file provided" };

    const xmlContent = await file.text();
    const { posts, errors } = parseWxr(xmlContent);

    let imported = 0;
    for (const post of posts) {
      try {
        const postType = post.type === "page" ? PostType.page : PostType.post;
        const slug = post.slug || slugify(post.title);

        await prisma.post.upsert({
          where: {
            workspaceId_type_slug: {
              workspaceId: ctx.workspaceId,
              type: postType,
              slug,
            },
          },
          create: {
            workspaceId: ctx.workspaceId,
            authorId: ctx.userId,
            type: postType,
            title: post.title,
            slug,
            contentHtml: post.content || null,
            status: (post.status as PostStatus) || PostStatus.draft,
            publishedAt: post.publishedAt ? new Date(post.publishedAt) : null,
          },
          update: {
            title: post.title,
            contentHtml: post.content || null,
            status: (post.status as PostStatus) || PostStatus.draft,
          },
        });
        imported++;
      } catch (e) {
        errors.push(`Post "${post.title}": ${e instanceof Error ? e.message : "unknown error"}`);
      }
    }

    await createAuditLog({
      workspaceId: ctx.workspaceId,
      actorId: ctx.userId,
      action: "import.wxr",
      metadata: { imported, errors: errors.length },
    });

    revalidatePath("/posts");
    return { imported, errors };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to import WXR" };
  }
}

export async function importMarkdown(
  formData: FormData
): Promise<{ imported: number; errors: string[] } | { error: string }> {
  try {
    const ctx = await requireSettingsPermission();
    const file = formData.get("file") as File | null;
    if (!file) return { error: "No file provided" };

    const content = await file.text();
    const post = importMarkdownPost(content);
    const errors: string[] = [];

    try {
      const slug = post.slug || slugify(post.title);
      const postType = PostType.post;

      await prisma.post.upsert({
        where: {
          workspaceId_type_slug: {
            workspaceId: ctx.workspaceId,
            type: postType,
            slug,
          },
        },
        create: {
          workspaceId: ctx.workspaceId,
          authorId: ctx.userId,
          type: postType,
          title: post.title,
          slug,
          excerpt: post.excerpt || null,
          contentHtml: post.content || null,
          status: (post.status as PostStatus) || PostStatus.draft,
          publishedAt: post.publishedAt ? new Date(post.publishedAt) : null,
        },
        update: {
          title: post.title,
          excerpt: post.excerpt || null,
          contentHtml: post.content || null,
          status: (post.status as PostStatus) || PostStatus.draft,
        },
      });
    } catch (e) {
      errors.push(`Post "${post.title}": ${e instanceof Error ? e.message : "unknown error"}`);
    }

    await createAuditLog({
      workspaceId: ctx.workspaceId,
      actorId: ctx.userId,
      action: "import.markdown",
      metadata: { title: post.title, errors: errors.length },
    });

    revalidatePath("/posts");
    return { imported: errors.length === 0 ? 1 : 0, errors };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to import Markdown" };
  }
}

export async function importJson(
  formData: FormData
): Promise<{
  imported: { taxonomies: number; terms: number; posts: number; menus: number; settings: number };
  errors: string[];
} | { error: string }> {
  try {
    const ctx = await requireSettingsPermission();
    const file = formData.get("file") as File | null;
    if (!file) return { error: "No file provided" };

    const content = await file.text();
    let data: BackupData;
    try {
      data = JSON.parse(content) as BackupData;
    } catch {
      return { error: "Invalid JSON file" };
    }

    if (!data.version) {
      return { error: "Invalid backup file: missing version field" };
    }

    const result = await importJsonBackup(ctx.workspaceId, ctx.userId, data);

    await createAuditLog({
      workspaceId: ctx.workspaceId,
      actorId: ctx.userId,
      action: "import.json",
      metadata: {
        taxonomies: result.taxonomies,
        terms: result.terms,
        posts: result.posts,
        menus: result.menus,
        settings: result.settings,
        errors: result.errors.length,
      },
    });

    revalidatePath("/posts");
    revalidatePath("/taxonomies");
    revalidatePath("/menus");
    revalidatePath("/settings");

    return {
      imported: {
        taxonomies: result.taxonomies,
        terms: result.terms,
        posts: result.posts,
        menus: result.menus,
        settings: result.settings,
      },
      errors: result.errors,
    };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to import JSON backup" };
  }
}

export async function exportJson(): Promise<{ data: string } | { error: string }> {
  try {
    const ctx = await requireSettingsPermission();
    const backup = await exportJsonBackup(ctx.workspaceId);

    await createAuditLog({
      workspaceId: ctx.workspaceId,
      actorId: ctx.userId,
      action: "export.json",
      metadata: { posts: backup.posts.length },
    });

    return { data: JSON.stringify(backup, null, 2) };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to export JSON" };
  }
}

export async function exportMarkdownAll(): Promise<{ data: string } | { error: string }> {
  try {
    const ctx = await requireSettingsPermission();

    const posts = await prisma.post.findMany({
      where: { workspaceId: ctx.workspaceId },
      include: {
        postTerms: {
          include: {
            term: {
              include: { taxonomy: true },
            },
          },
        },
      },
    });

    const markdownFiles: { filename: string; content: string }[] = [];

    for (const post of posts) {
      const categories = post.postTerms
        .filter((pt) => pt.term.taxonomy.slug === "category")
        .map((pt) => pt.term.name);
      const tags = post.postTerms
        .filter((pt) => pt.term.taxonomy.slug === "tag")
        .map((pt) => pt.term.name);

      const md = exportPostToMarkdown({
        title: post.title,
        slug: post.slug,
        status: post.status,
        excerpt: post.excerpt,
        publishedAt: post.publishedAt,
        categories,
        tags,
        contentHtml: post.contentHtml,
        contentJson: post.contentJson,
      });

      markdownFiles.push({
        filename: `${post.slug}.md`,
        content: md,
      });
    }

    await createAuditLog({
      workspaceId: ctx.workspaceId,
      actorId: ctx.userId,
      action: "export.markdown",
      metadata: { posts: markdownFiles.length },
    });

    // Return as JSON array of files (client will handle download)
    return { data: JSON.stringify(markdownFiles, null, 2) };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to export Markdown" };
  }
}
