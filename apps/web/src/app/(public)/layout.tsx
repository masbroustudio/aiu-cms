import Link from "next/link";
import { prisma } from "@aiu/db";
import { PublicMobileNav } from "@/components/public/mobile-nav";
import { getPublicWorkspaceId } from "@/lib/public-workspace";

export const dynamic = "force-dynamic";

interface MenuItem {
  id: string;
  label: string;
  linkType: string;
  linkRef: string;
  position: number;
  parentId: string | null;
}

async function getMenuByLocation(location: string, workspaceId: string) {
  const menu = await prisma.menu.findFirst({
    where: { location, workspaceId },
    include: { items: { orderBy: { position: "asc" } } },
  });
  return menu;
}

function getMenuItemHref(item: MenuItem): string {
  switch (item.linkType) {
    case "post":
      return `/blog/${item.linkRef}`;
    case "page":
      return `/${item.linkRef}`;
    case "custom":
    default:
      return item.linkRef;
  }
}

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const workspaceId = await getPublicWorkspaceId();
  const headerMenu = await getMenuByLocation("header", workspaceId);
  const footerMenu = await getMenuByLocation("footer", workspaceId);

  const headerItems = (headerMenu?.items ?? []) as MenuItem[];
  const footerItems = (footerMenu?.items ?? []) as MenuItem[];

  return (
    <div className="flex min-h-screen flex-col">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link href="/" className="text-xl font-bold">
            AIU CMS
          </Link>

          {/* Desktop navigation */}
          <nav className="hidden items-center gap-6 md:flex">
            {headerItems
              .filter((item) => !item.parentId)
              .map((item) => (
                <Link
                  key={item.id}
                  href={getMenuItemHref(item)}
                  className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  {item.label}
                </Link>
              ))}
          </nav>

          {/* Mobile hamburger */}
          <PublicMobileNav items={headerItems.filter((item) => !item.parentId).map((item) => ({
            label: item.label,
            href: getMenuItemHref(item),
          }))} />
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1">
        <div className="mx-auto max-w-5xl px-4 py-8">
          {children}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t bg-muted/50">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 px-4 py-8 md:flex-row md:justify-between">
          <p className="text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} AIU CMS. All rights reserved.
          </p>
          {footerItems.length > 0 && (
            <nav className="flex items-center gap-4">
              {footerItems
                .filter((item) => !item.parentId)
                .map((item) => (
                  <Link
                    key={item.id}
                    href={getMenuItemHref(item)}
                    className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {item.label}
                  </Link>
                ))}
            </nav>
          )}
        </div>
      </footer>
    </div>
  );
}
