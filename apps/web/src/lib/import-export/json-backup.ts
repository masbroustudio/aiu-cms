import { prisma } from "@aiu/db";

const BACKUP_VERSION = "1.0.0";

export interface BackupData {
  version: string;
  exportedAt: string;
  workspaceId: string;
  taxonomies: BackupTaxonomy[];
  terms: BackupTerm[];
  posts: BackupPost[];
  postTerms: BackupPostTerm[];
  menus: BackupMenu[];
  menuItems: BackupMenuItem[];
  settings: BackupSetting[];
  media: BackupMedia[];
}

interface BackupTaxonomy {
  id: string;
  name: string;
  slug: string;
  hierarchical: boolean;
}

interface BackupTerm {
  id: string;
  taxonomyId: string;
  name: string;
  slug: string;
  parentId: string | null;
}

interface BackupPost {
  id: string;
  authorId: string;
  type: string;
  title: string;
  slug: string;
  excerpt: string | null;
  contentJson: unknown;
  contentHtml: string | null;
  status: string;
  visibility: string;
  seo: unknown;
  publishedAt: string | null;
  createdAt: string;
}

interface BackupPostTerm {
  postId: string;
  termId: string;
}

interface BackupMenu {
  id: string;
  name: string;
  location: string | null;
}

interface BackupMenuItem {
  id: string;
  menuId: string;
  parentId: string | null;
  label: string;
  linkType: string;
  linkRef: string;
  position: number;
}

interface BackupSetting {
  id: string;
  key: string;
  value: unknown;
}

interface BackupMedia {
  id: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: string;
  width: number | null;
  height: number | null;
  altText: string | null;
}

export async function exportJsonBackup(workspaceId: string): Promise<BackupData> {
  const [taxonomies, terms, posts, postTerms, menus, menuItems, settings, media] =
    await Promise.all([
      prisma.taxonomy.findMany({ where: { workspaceId } }),
      prisma.term.findMany({
        where: { taxonomy: { workspaceId } },
      }),
      prisma.post.findMany({ where: { workspaceId } }),
      prisma.postTerm.findMany({
        where: { post: { workspaceId } },
      }),
      prisma.menu.findMany({ where: { workspaceId } }),
      prisma.menuItem.findMany({
        where: { menu: { workspaceId } },
      }),
      prisma.setting.findMany({ where: { workspaceId } }),
      prisma.media.findMany({ where: { workspaceId } }),
    ]);

  return {
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    workspaceId,
    taxonomies: taxonomies.map((t) => ({
      id: t.id,
      name: t.name,
      slug: t.slug,
      hierarchical: t.hierarchical,
    })),
    terms: terms.map((t) => ({
      id: t.id,
      taxonomyId: t.taxonomyId,
      name: t.name,
      slug: t.slug,
      parentId: t.parentId,
    })),
    posts: posts.map((p) => ({
      id: p.id,
      authorId: p.authorId,
      type: p.type,
      title: p.title,
      slug: p.slug,
      excerpt: p.excerpt,
      contentJson: p.contentJson,
      contentHtml: p.contentHtml,
      status: p.status,
      visibility: p.visibility,
      seo: p.seo,
      publishedAt: p.publishedAt?.toISOString() ?? null,
      createdAt: p.createdAt.toISOString(),
    })),
    postTerms: postTerms.map((pt) => ({
      postId: pt.postId,
      termId: pt.termId,
    })),
    menus: menus.map((m) => ({
      id: m.id,
      name: m.name,
      location: m.location,
    })),
    menuItems: menuItems.map((mi) => ({
      id: mi.id,
      menuId: mi.menuId,
      parentId: mi.parentId,
      label: mi.label,
      linkType: mi.linkType,
      linkRef: mi.linkRef,
      position: mi.position,
    })),
    settings: settings.map((s) => ({
      id: s.id,
      key: s.key,
      value: s.value,
    })),
    media: media.map((m) => ({
      id: m.id,
      storageKey: m.storageKey,
      mimeType: m.mimeType,
      sizeBytes: m.sizeBytes.toString(),
      width: m.width,
      height: m.height,
      altText: m.altText,
    })),
  };
}

export interface ImportJsonResult {
  taxonomies: number;
  terms: number;
  posts: number;
  postTerms: number;
  menus: number;
  menuItems: number;
  settings: number;
  errors: string[];
}

export async function importJsonBackup(
  workspaceId: string,
  authorId: string,
  data: BackupData
): Promise<ImportJsonResult> {
  const errors: string[] = [];
  const result: ImportJsonResult = {
    taxonomies: 0,
    terms: 0,
    posts: 0,
    postTerms: 0,
    menus: 0,
    menuItems: 0,
    settings: 0,
    errors: [],
  };

  if (!data.version) {
    errors.push("Invalid backup: missing version field");
    result.errors = errors;
    return result;
  }

  // Import taxonomies
  for (const taxonomy of data.taxonomies || []) {
    try {
      await prisma.taxonomy.upsert({
        where: { workspaceId_slug: { workspaceId, slug: taxonomy.slug } },
        create: {
          id: taxonomy.id,
          workspaceId,
          name: taxonomy.name,
          slug: taxonomy.slug,
          hierarchical: taxonomy.hierarchical,
        },
        update: {
          name: taxonomy.name,
          hierarchical: taxonomy.hierarchical,
        },
      });
      result.taxonomies++;
    } catch (e) {
      errors.push(`Taxonomy "${taxonomy.name}": ${e instanceof Error ? e.message : "unknown error"}`);
    }
  }

  // Import terms
  for (const term of data.terms || []) {
    try {
      await prisma.term.upsert({
        where: { id: term.id },
        create: {
          id: term.id,
          taxonomyId: term.taxonomyId,
          name: term.name,
          slug: term.slug,
          parentId: term.parentId,
        },
        update: {
          name: term.name,
          slug: term.slug,
          parentId: term.parentId,
        },
      });
      result.terms++;
    } catch (e) {
      errors.push(`Term "${term.name}": ${e instanceof Error ? e.message : "unknown error"}`);
    }
  }

  // Import posts
  for (const post of data.posts || []) {
    try {
      await prisma.post.upsert({
        where: {
          workspaceId_type_slug: {
            workspaceId,
            type: post.type as "post" | "page" | "custom",
            slug: post.slug,
          },
        },
        create: {
          id: post.id,
          workspaceId,
          authorId: authorId,
          type: post.type as "post" | "page" | "custom",
          title: post.title,
          slug: post.slug,
          excerpt: post.excerpt,
          contentJson: post.contentJson as object | undefined,
          contentHtml: post.contentHtml,
          status: post.status as "draft" | "review" | "scheduled" | "published" | "archived" | "trash",
          visibility: post.visibility as "public_" | "private_" | "password_",
          seo: post.seo as object | undefined,
          publishedAt: post.publishedAt ? new Date(post.publishedAt) : null,
        },
        update: {
          title: post.title,
          excerpt: post.excerpt,
          contentJson: post.contentJson as object | undefined,
          contentHtml: post.contentHtml,
          status: post.status as "draft" | "review" | "scheduled" | "published" | "archived" | "trash",
          seo: post.seo as object | undefined,
        },
      });
      result.posts++;
    } catch (e) {
      errors.push(`Post "${post.title}": ${e instanceof Error ? e.message : "unknown error"}`);
    }
  }

  // Import postTerms
  for (const pt of data.postTerms || []) {
    try {
      await prisma.postTerm.upsert({
        where: { postId_termId: { postId: pt.postId, termId: pt.termId } },
        create: { postId: pt.postId, termId: pt.termId },
        update: {},
      });
      result.postTerms++;
    } catch (e) {
      errors.push(`PostTerm: ${e instanceof Error ? e.message : "unknown error"}`);
    }
  }

  // Import menus
  for (const menu of data.menus || []) {
    try {
      await prisma.menu.upsert({
        where: { id: menu.id },
        create: {
          id: menu.id,
          workspaceId,
          name: menu.name,
          location: menu.location,
        },
        update: {
          name: menu.name,
          location: menu.location,
        },
      });
      result.menus++;
    } catch (e) {
      errors.push(`Menu "${menu.name}": ${e instanceof Error ? e.message : "unknown error"}`);
    }
  }

  // Import menuItems
  for (const mi of data.menuItems || []) {
    try {
      await prisma.menuItem.upsert({
        where: { id: mi.id },
        create: {
          id: mi.id,
          menuId: mi.menuId,
          parentId: mi.parentId,
          label: mi.label,
          linkType: mi.linkType,
          linkRef: mi.linkRef,
          position: mi.position,
        },
        update: {
          label: mi.label,
          linkType: mi.linkType,
          linkRef: mi.linkRef,
          position: mi.position,
          parentId: mi.parentId,
        },
      });
      result.menuItems++;
    } catch (e) {
      errors.push(`MenuItem "${mi.label}": ${e instanceof Error ? e.message : "unknown error"}`);
    }
  }

  // Import settings
  for (const setting of data.settings || []) {
    try {
      await prisma.setting.upsert({
        where: { workspaceId_key: { workspaceId, key: setting.key } },
        create: {
          workspaceId,
          key: setting.key,
          value: setting.value as object,
        },
        update: {
          value: setting.value as object,
        },
      });
      result.settings++;
    } catch (e) {
      errors.push(`Setting "${setting.key}": ${e instanceof Error ? e.message : "unknown error"}`);
    }
  }

  result.errors = errors;
  return result;
}
