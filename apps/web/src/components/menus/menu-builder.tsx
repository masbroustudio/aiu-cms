"use client";

import { useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ChevronUp,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Pencil,
  Trash2,
  Plus,
  GripVertical,
} from "lucide-react";
import {
  createMenu,
  deleteMenu,
  addMenuItem,
  updateMenuItem,
  deleteMenuItem,
  reorderMenuItems,
} from "@/app/(admin)/menus/actions";

interface MenuItem {
  id: string;
  menuId: string;
  parentId: string | null;
  label: string;
  linkType: string;
  linkRef: string;
  position: number;
}

interface Menu {
  id: string;
  name: string;
  location: string | null;
  items: MenuItem[];
}

interface MenuBuilderProps {
  menus: Menu[];
}

export function MenuBuilder({ menus }: MenuBuilderProps) {
  const [selectedMenuId, setSelectedMenuId] = useState<string | null>(
    menus[0]?.id || null
  );
  const [isPending, startTransition] = useTransition();

  // New menu form
  const [newMenuName, setNewMenuName] = useState("");
  const [newMenuLocation, setNewMenuLocation] = useState("");

  // New item form
  const [newItemLabel, setNewItemLabel] = useState("");
  const [newItemLinkType, setNewItemLinkType] = useState("custom");
  const [newItemLinkRef, setNewItemLinkRef] = useState("");
  const [newItemParentId, setNewItemParentId] = useState("");

  // Edit item state
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");

  const selectedMenu = menus.find((m) => m.id === selectedMenuId);

  const handleCreateMenu = () => {
    if (!newMenuName.trim()) return;
    startTransition(async () => {
      const result = await createMenu({
        name: newMenuName.trim(),
        location: newMenuLocation || undefined,
      });
      if ("id" in result) {
        setSelectedMenuId(result.id);
      }
      setNewMenuName("");
      setNewMenuLocation("");
    });
  };

  const handleDeleteMenu = (id: string) => {
    startTransition(async () => {
      await deleteMenu(id);
      if (selectedMenuId === id) setSelectedMenuId(null);
    });
  };

  const handleAddItem = () => {
    if (!newItemLabel.trim() || !newItemLinkRef.trim() || !selectedMenuId)
      return;
    startTransition(async () => {
      await addMenuItem(selectedMenuId, {
        label: newItemLabel.trim(),
        linkType: newItemLinkType,
        linkRef: newItemLinkRef.trim(),
        parentId: newItemParentId || undefined,
      });
      setNewItemLabel("");
      setNewItemLinkRef("");
      setNewItemParentId("");
    });
  };

  const handleEditItem = (id: string) => {
    if (!editLabel.trim()) return;
    startTransition(async () => {
      await updateMenuItem(id, { label: editLabel.trim() });
      setEditingItemId(null);
      setEditLabel("");
    });
  };

  const handleDeleteItem = (id: string) => {
    startTransition(async () => {
      await deleteMenuItem(id);
    });
  };

  const handleMoveUp = (item: MenuItem) => {
    if (!selectedMenu) return;
    const items = selectedMenu.items.sort((a, b) => a.position - b.position);
    const idx = items.findIndex((i) => i.id === item.id);
    if (idx <= 0) return;
    const newItems = items.map((i, index) => {
      if (index === idx) return { id: i.id, position: idx - 1, parentId: i.parentId };
      if (index === idx - 1)
        return { id: i.id, position: idx, parentId: i.parentId };
      return { id: i.id, position: index, parentId: i.parentId };
    });
    startTransition(async () => {
      await reorderMenuItems(selectedMenu.id, newItems);
    });
  };

  const handleMoveDown = (item: MenuItem) => {
    if (!selectedMenu) return;
    const items = selectedMenu.items.sort((a, b) => a.position - b.position);
    const idx = items.findIndex((i) => i.id === item.id);
    if (idx >= items.length - 1) return;
    const newItems = items.map((i, index) => {
      if (index === idx) return { id: i.id, position: idx + 1, parentId: i.parentId };
      if (index === idx + 1)
        return { id: i.id, position: idx, parentId: i.parentId };
      return { id: i.id, position: index, parentId: i.parentId };
    });
    startTransition(async () => {
      await reorderMenuItems(selectedMenu.id, newItems);
    });
  };

  const handleIndent = (item: MenuItem) => {
    if (!selectedMenu) return;
    const items = selectedMenu.items.sort((a, b) => a.position - b.position);
    const idx = items.findIndex((i) => i.id === item.id);
    if (idx <= 0) return;
    const parentCandidate = items[idx - 1];
    if (!parentCandidate) return;
    const newItems = items.map((i) => ({
      id: i.id,
      position: i.position,
      parentId: i.id === item.id ? parentCandidate.id : i.parentId,
    }));
    startTransition(async () => {
      await reorderMenuItems(selectedMenu.id, newItems);
    });
  };

  const handleOutdent = (item: MenuItem) => {
    if (!selectedMenu || !item.parentId) return;
    const items = selectedMenu.items;
    const newItems = items.map((i) => ({
      id: i.id,
      position: i.position,
      parentId: i.id === item.id ? null : i.parentId,
    }));
    startTransition(async () => {
      await reorderMenuItems(selectedMenu.id, newItems);
    });
  };

  const getItemDepth = (item: MenuItem, allItems: MenuItem[]): number => {
    let depth = 0;
    let current = item;
    while (current.parentId) {
      depth++;
      const parent = allItems.find((i) => i.id === current.parentId);
      if (!parent) break;
      current = parent;
    }
    return depth;
  };

  return (
    <div
      className={`flex gap-6 flex-col lg:flex-row ${isPending ? "opacity-60 pointer-events-none" : ""}`}
    >
      {/* Left panel: Menu list */}
      <div className="w-full lg:w-72 space-y-4">
        <div className="rounded-lg border p-4 space-y-3">
          <h3 className="text-sm font-medium">Menus</h3>
          {menus.length === 0 ? (
            <p className="text-sm text-muted-foreground">No menus yet</p>
          ) : (
            <div className="space-y-1">
              {menus.map((menu) => (
                <div
                  key={menu.id}
                  className={`flex items-center justify-between rounded px-3 py-2 text-sm cursor-pointer ${
                    selectedMenuId === menu.id
                      ? "bg-accent text-accent-foreground"
                      : "hover:bg-muted"
                  }`}
                  onClick={() => setSelectedMenuId(menu.id)}
                >
                  <span>{menu.name}</span>
                  <div className="flex items-center gap-1">
                    {menu.location && (
                      <Badge variant="outline" className="text-xs">
                        {menu.location}
                      </Badge>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteMenu(menu.id);
                      }}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* New menu form */}
          <div className="space-y-2 border-t pt-3">
            <Input
              placeholder="Menu name"
              value={newMenuName}
              onChange={(e) => setNewMenuName(e.target.value)}
            />
            <Select value={newMenuLocation} onValueChange={setNewMenuLocation}>
              <SelectTrigger>
                <SelectValue placeholder="Location (optional)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="header">Header</SelectItem>
                <SelectItem value="footer">Footer</SelectItem>
                <SelectItem value="sidebar">Sidebar</SelectItem>
              </SelectContent>
            </Select>
            <Button
              onClick={handleCreateMenu}
              className="w-full"
              disabled={!newMenuName.trim()}
            >
              <Plus className="mr-1 h-4 w-4" />
              New Menu
            </Button>
          </div>
        </div>
      </div>

      {/* Right panel: Menu items */}
      <div className="flex-1 space-y-4">
        {selectedMenu ? (
          <>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium">{selectedMenu.name}</h3>
              {selectedMenu.location && (
                <Badge variant="outline">{selectedMenu.location}</Badge>
              )}
            </div>

            {/* Item list */}
            <div className="rounded-lg border">
              {selectedMenu.items.length === 0 ? (
                <p className="p-4 text-center text-sm text-muted-foreground">
                  No items in this menu. Add one below.
                </p>
              ) : (
                <div className="p-2 space-y-1">
                  {selectedMenu.items
                    .sort((a, b) => a.position - b.position)
                    .map((item) => {
                      const depth = getItemDepth(item, selectedMenu.items);
                      return (
                        <div
                          key={item.id}
                          className="flex items-center gap-2 rounded px-2 py-1.5 hover:bg-muted"
                          style={{ paddingLeft: `${depth * 24 + 8}px` }}
                        >
                          <GripVertical className="h-4 w-4 text-muted-foreground" />
                          {editingItemId === item.id ? (
                            <>
                              <Input
                                value={editLabel}
                                onChange={(e) => setEditLabel(e.target.value)}
                                className="h-7 flex-1"
                                autoFocus
                                onKeyDown={(e) => {
                                  if (e.key === "Enter")
                                    handleEditItem(item.id);
                                  if (e.key === "Escape")
                                    setEditingItemId(null);
                                }}
                              />
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => handleEditItem(item.id)}
                              >
                                <Plus className="h-3 w-3" />
                              </Button>
                            </>
                          ) : (
                            <>
                              <span className="flex-1 text-sm">
                                {item.label}
                              </span>
                              <Badge variant="outline" className="text-xs">
                                {item.linkType}
                              </Badge>
                              <span className="text-xs text-muted-foreground max-w-[100px] truncate">
                                {item.linkRef}
                              </span>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={() => handleMoveUp(item)}
                              >
                                <ChevronUp className="h-3 w-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={() => handleMoveDown(item)}
                              >
                                <ChevronDown className="h-3 w-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={() => handleIndent(item)}
                              >
                                <ChevronRight className="h-3 w-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={() => handleOutdent(item)}
                              >
                                <ChevronLeft className="h-3 w-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={() => {
                                  setEditingItemId(item.id);
                                  setEditLabel(item.label);
                                }}
                              >
                                <Pencil className="h-3 w-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 text-destructive"
                                onClick={() => handleDeleteItem(item.id)}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </>
                          )}
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            {/* Add item form */}
            <div className="rounded-lg border p-4 space-y-3">
              <h4 className="text-sm font-medium">Add Menu Item</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Label</Label>
                  <Input
                    placeholder="Item label"
                    value={newItemLabel}
                    onChange={(e) => setNewItemLabel(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Link Type</Label>
                  <Select
                    value={newItemLinkType}
                    onValueChange={setNewItemLinkType}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="custom">Custom URL</SelectItem>
                      <SelectItem value="post">Post</SelectItem>
                      <SelectItem value="page">Page</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Link Reference</Label>
                  <Input
                    placeholder={
                      newItemLinkType === "custom"
                        ? "https://..."
                        : "slug"
                    }
                    value={newItemLinkRef}
                    onChange={(e) => setNewItemLinkRef(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Parent (optional)</Label>
                  <Select
                    value={newItemParentId}
                    onValueChange={setNewItemParentId}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="None" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {selectedMenu.items.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button
                onClick={handleAddItem}
                disabled={!newItemLabel.trim() || !newItemLinkRef.trim()}
              >
                <Plus className="mr-1 h-4 w-4" />
                Add Item
              </Button>
            </div>
          </>
        ) : (
          <div className="rounded-lg border p-8 text-center text-muted-foreground">
            <p>Select a menu from the list or create a new one.</p>
          </div>
        )}
      </div>
    </div>
  );
}
