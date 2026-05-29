import { MenuBuilder } from "@/components/menus/menu-builder";
import { getMenus } from "./actions";

export default async function MenusPage() {
  const menus = await getMenus();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Menus</h1>
        <p className="mt-1 text-muted-foreground">
          Create and manage navigation menus for your site.
        </p>
      </div>

      <MenuBuilder
        menus={menus.map((menu) => ({
          id: menu.id,
          name: menu.name,
          location: menu.location,
          items: menu.items.map((item) => ({
            id: item.id,
            menuId: item.menuId,
            parentId: item.parentId,
            label: item.label,
            linkType: item.linkType,
            linkRef: item.linkRef,
            position: item.position,
          })),
        }))}
      />
    </div>
  );
}
