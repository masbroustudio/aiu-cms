import { Badge } from "@/components/ui/badge";
import type { PostStatus } from "@aiu/db";

const statusConfig: Record<
  string,
  { label: string; variant: "default" | "secondary" | "destructive" | "outline"; className?: string }
> = {
  draft: { label: "Draft", variant: "secondary" },
  published: { label: "Published", variant: "default", className: "bg-green-600 hover:bg-green-600/80" },
  scheduled: { label: "Scheduled", variant: "outline", className: "text-blue-600 border-blue-600" },
  archived: { label: "Archived", variant: "secondary" },
  review: { label: "In Review", variant: "outline" },
  trash: { label: "Trash", variant: "destructive" },
};

interface StatusBadgeProps {
  status: PostStatus | string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = statusConfig[status] || { label: status, variant: "secondary" as const };
  return (
    <Badge variant={config.variant} className={config.className}>
      {config.label}
    </Badge>
  );
}
