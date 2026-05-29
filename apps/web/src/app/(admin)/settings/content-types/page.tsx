import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button";
import { Plus, Pencil, Trash2, Layers } from "lucide-react";
import { getContentTypes, deleteContentType } from "./actions";
import type { FieldDefinition } from "./actions";
import { cn } from "@/lib/utils";

export default async function ContentTypesPage() {
  const contentTypes = await getContentTypes();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Content Types</h1>
          <p className="text-muted-foreground">
            Define custom post types with configurable fields.
          </p>
        </div>
        <Link
          href="/settings/content-types/new"
          className={cn(buttonVariants({ variant: "default" }))}
        >
          <Plus className="mr-2 h-4 w-4" />
          Create Content Type
        </Link>
      </div>

      {contentTypes.length === 0 ? (
        <div className="rounded-lg border border-dashed p-12 text-center">
          <Layers className="mx-auto h-12 w-12 text-muted-foreground" />
          <h3 className="mt-4 text-lg font-medium">No content types yet</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Create your first custom content type to extend beyond standard posts and pages.
          </p>
          <Link
            href="/settings/content-types/new"
            className={cn(buttonVariants({ variant: "default" }), "mt-4")}
          >
            <Plus className="mr-2 h-4 w-4" />
            Create Content Type
          </Link>
        </div>
      ) : (
        <div className="rounded-md border">
          <div className="grid grid-cols-[1fr_1fr_auto_auto] gap-4 border-b px-4 py-3 text-sm font-medium text-muted-foreground">
            <span>Name</span>
            <span>Slug</span>
            <span>Fields</span>
            <span>Actions</span>
          </div>
          {contentTypes.map((ct) => {
            const fields = (ct.fields as unknown as FieldDefinition[]) || [];
            return (
              <div
                key={ct.id}
                className="grid grid-cols-[1fr_1fr_auto_auto] items-center gap-4 border-b px-4 py-3 last:border-b-0"
              >
                <div className="flex items-center gap-2">
                  <span className="font-medium">{ct.name}</span>
                  {ct.icon && (
                    <Badge variant="secondary" className="text-xs">
                      {ct.icon}
                    </Badge>
                  )}
                </div>
                <span className="text-sm text-muted-foreground">{ct.slug}</span>
                <Badge variant="outline">{fields.length} fields</Badge>
                <div className="flex items-center gap-1">
                  <Link
                    href={`/settings/content-types/${ct.id}/edit`}
                    className={cn(
                      buttonVariants({ variant: "ghost", size: "icon" }),
                      "h-8 w-8"
                    )}
                  >
                    <Pencil className="h-4 w-4" />
                  </Link>
                  <form
                    action={async () => {
                      "use server";
                      await deleteContentType(ct.id);
                    }}
                  >
                    <Button
                      type="submit"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
