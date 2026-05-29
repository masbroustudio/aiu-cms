import Link from "next/link";
import {
  LayoutDashboard,
  FileText,
  Image,
  Tags,
  Menu as MenuIcon,
  MessageSquare,
  CreditCard,
  Settings,
  Sparkles,
  Shield,
  Activity,
  ArrowUpDown,
  Bell,
  LogOut,
  User,
  Layers,
} from "lucide-react";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getLocale } from "next-intl/server";
import { ThemeToggle } from "@/components/theme-toggle";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { AdminAiWrapper } from "@/components/ai/admin-ai-wrapper";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { auth, signOut } from "@/lib/auth";
import { Toaster } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MobileSidebar } from "./mobile-sidebar";

const navGroups = [
  {
    label: "Content",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/posts", label: "Posts", icon: FileText },
      { href: "/media", label: "Media", icon: Image },
      { href: "/taxonomies", label: "Taxonomies", icon: Tags },
      { href: "/menus", label: "Menus", icon: MenuIcon },
      { href: "/comments", label: "Comments", icon: MessageSquare },
    ],
  },
  {
    label: "AI",
    items: [
      { href: "/settings/ai", label: "AI", icon: Sparkles },
      { href: "/settings/ai-logs", label: "AI Logs", icon: Activity },
    ],
  },
  {
    label: "Billing",
    items: [{ href: "/billing", label: "Billing", icon: CreditCard }],
  },
  {
    label: "Platform",
    items: [
      { href: "/settings", label: "Settings", icon: Settings },
      {
        href: "/settings/content-types",
        label: "Content Types",
        icon: Layers,
      },
      { href: "/settings/audit-log", label: "Audit Log", icon: Shield },
      {
        href: "/settings/import-export",
        label: "Import/Export",
        icon: ArrowUpDown,
      },
      { href: "/notifications", label: "Notifications", icon: Bell },
    ],
  },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <NextIntlClientProvider messages={messages} locale={locale}>
      <div className="flex h-screen overflow-hidden">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 flex-shrink-0 border-r border-sidebar-border bg-sidebar md:flex md:flex-col">
          <div className="flex h-14 items-center border-b border-sidebar-border px-4">
            <Link
              href="/dashboard"
              className="text-lg font-semibold text-sidebar-foreground"
            >
              AIU CMS
            </Link>
          </div>
          <nav className="flex-1 overflow-y-auto p-2">
            {navGroups.map((group) => (
              <div key={group.label} className="mb-3">
                <div className="px-3 py-1 text-xs font-semibold uppercase text-muted-foreground">
                  {group.label}
                </div>
                <div className="space-y-0.5">
                  {group.items.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground hover:bg-accent hover:text-accent-foreground"
                    >
                      <item.icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </nav>
        </aside>

        {/* Main content area */}
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Topbar */}
          <header className="flex h-14 items-center justify-between border-b px-4">
            <div className="flex items-center gap-2 md:hidden">
              <MobileSidebar navGroups={navGroups} />
              <span className="text-lg font-semibold">AIU CMS</span>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <NotificationBell />
              <AdminAiWrapper />
              <LocaleSwitcher />
              <ThemeToggle />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex h-8 w-8 items-center justify-center rounded-full bg-muted">
                    <User className="h-4 w-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <div className="px-2 py-1.5">
                    <p className="text-sm font-medium">
                      {session?.user?.name || "User"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {session?.user?.email}
                    </p>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/settings/profile">Profile</Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <form
                    action={async () => {
                      "use server";
                      await signOut({ redirectTo: "/login" });
                    }}
                  >
                    <DropdownMenuItem asChild>
                      <button type="submit" className="w-full">
                        <LogOut className="mr-2 h-4 w-4" />
                        Logout
                      </button>
                    </DropdownMenuItem>
                  </form>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          {/* Page content */}
          <main className="flex-1 overflow-y-auto p-6">{children}</main>
        </div>
        <Toaster />
      </div>
    </NextIntlClientProvider>
  );
}
