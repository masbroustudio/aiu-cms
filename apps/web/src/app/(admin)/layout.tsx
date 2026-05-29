import Link from "next/link";
import {
  LayoutDashboard,
  FileText,
  Image,
  Tags,
  Menu,
  MessageSquare,
  CreditCard,
  Settings,
  Sparkles,
  Shield,
  Activity,
  ArrowUpDown,
  Bell,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { AdminAiWrapper } from "@/components/ai/admin-ai-wrapper";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { auth } from "@/lib/auth";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/posts", label: "Posts", icon: FileText },
  { href: "/media", label: "Media", icon: Image },
  { href: "/taxonomies", label: "Taxonomies", icon: Tags },
  { href: "/menus", label: "Menus", icon: Menu },
  { href: "/comments", label: "Comments", icon: MessageSquare },
  { href: "/billing", label: "Billing", icon: CreditCard },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/settings/ai", label: "AI", icon: Sparkles },
  { href: "/settings/ai-logs", label: "AI Logs", icon: Activity },
  { href: "/settings/audit-log", label: "Audit Log", icon: Shield },
  { href: "/settings/import-export", label: "Import/Export", icon: ArrowUpDown },
  { href: "/notifications", label: "Notifications", icon: Bell },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="hidden w-64 flex-shrink-0 border-r border-sidebar-border bg-sidebar md:flex md:flex-col">
        <div className="flex h-14 items-center border-b border-sidebar-border px-4">
          <Link href="/dashboard" className="text-lg font-semibold text-sidebar-foreground">
            AIU CMS
          </Link>
        </div>
        <nav className="flex-1 space-y-1 p-2">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground hover:bg-accent hover:text-accent-foreground"
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>

      {/* Main content area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Topbar */}
        <header className="flex h-14 items-center justify-between border-b px-4">
          <div className="flex items-center gap-2 md:hidden">
            <span className="text-lg font-semibold">AIU CMS</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {session?.user && (
              <span className="text-sm text-muted-foreground">
                {session.user.name || session.user.email}
              </span>
            )}
            <NotificationBell />
            <AdminAiWrapper />
            <ThemeToggle />
            <div className="h-8 w-8 rounded-full bg-muted" aria-label="User avatar" />
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
