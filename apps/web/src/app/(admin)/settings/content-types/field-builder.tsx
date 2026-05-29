"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2, ArrowUp, ArrowDown, Pencil } from "lucide-react";
import type { FieldDefinition } from "./actions";

const FIELD_TYPES: { value: FieldDefinition["type"]; label: string }[] = [
  { value: "text", label: "Text" },
  { value: "textarea", label: "Textarea" },
  { value: "richtext", label: "Rich Text" },
  { value: "number", label: "Number" },
  { value: "boolean", label: "Boolean" },
  { value: "date", label: "Date" },
  { value: "select", label: "Select" },
  { value: "multiselect", label: "Multi Select" },
  { value: "media", label: "Media" },
  { value: "media_multiple", label: "Media (Multiple)" },
  { value: "url", label: "URL" },
  { value: "email", label: "Email" },
  { value: "color", label: "Color" },
];

interface FieldBuilderProps {
  fields: FieldDefinition[];
  onChange: (fields: FieldDefinition[]) => void;
}

function labelToKey(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9\s_]/g, "")
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

export function FieldBuilder({ fields, onChange }: FieldBuilderProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [fieldLabel, setFieldLabel] = useState("");
  const [fieldKey, setFieldKey] = useState("");
  const [fieldType, setFieldType] = useState<FieldDefinition["type"]>("text");
  const [fieldRequired, setFieldRequired] = useState(false);
  const [fieldOptions, setFieldOptions] = useState("");

  const resetForm = () => {
    setFieldLabel("");
    setFieldKey("");
    setFieldType("text");
    setFieldRequired(false);
    setFieldOptions("");
    setEditIndex(null);
  };

  const openAddDialog = () => {
    resetForm();
    setDialogOpen(true);
  };

  const openEditDialog = (index: number) => {
    const field = fields[index];
    if (!field) return;
    setFieldLabel(field.label);
    setFieldKey(field.key);
    setFieldType(field.type);
    setFieldRequired(field.required || false);
    setFieldOptions(field.options?.join("\n") || "");
    setEditIndex(index);
    setDialogOpen(true);
  };

  const handleLabelChange = (value: string) => {
    setFieldLabel(value);
    if (editIndex === null) {
      setFieldKey(labelToKey(value));
    }
  };

  const handleSaveField = () => {
    if (!fieldLabel.trim() || !fieldKey.trim()) return;

    const newField: FieldDefinition = {
      key: fieldKey,
      label: fieldLabel,
      type: fieldType,
      required: fieldRequired,
      ...(["select", "multiselect"].includes(fieldType) && fieldOptions.trim()
        ? { options: fieldOptions.split("\n").filter((o) => o.trim()) }
        : {}),
    };

    if (editIndex !== null) {
      const updated = [...fields];
      updated[editIndex] = newField;
      onChange(updated);
    } else {
      onChange([...fields, newField]);
    }
    setDialogOpen(false);
    resetForm();
  };

  const handleRemove = (index: number) => {
    onChange(fields.filter((_, i) => i !== index));
  };

  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const updated = [...fields];
    const prev = updated[index - 1]!;
    const curr = updated[index]!;
    updated[index - 1] = curr;
    updated[index] = prev;
    onChange(updated);
  };

  const handleMoveDown = (index: number) => {
    if (index === fields.length - 1) return;
    const updated = [...fields];
    const curr = updated[index]!;
    const next = updated[index + 1]!;
    updated[index] = next;
    updated[index + 1] = curr;
    onChange(updated);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-medium">Fields</Label>
        <Button type="button" variant="outline" size="sm" onClick={openAddDialog}>
          <Plus className="mr-1 h-3 w-3" />
          Add Field
        </Button>
      </div>

      {fields.length === 0 && (
        <div className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
          No fields defined. Click &quot;Add Field&quot; to get started.
        </div>
      )}

      <div className="space-y-2">
        {fields.map((field, index) => (
          <div
            key={`${field.key}-${index}`}
            className="flex items-center gap-2 rounded-md border p-3"
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium truncate">{field.label}</span>
                <Badge variant="secondary" className="text-xs">
                  {field.type}
                </Badge>
                {field.required && (
                  <Badge variant="destructive" className="text-xs">
                    required
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">{field.key}</p>
            </div>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => handleMoveUp(index)}
                disabled={index === 0}
              >
                <ArrowUp className="h-3 w-3" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => handleMoveDown(index)}
                disabled={index === fields.length - 1}
              >
                <ArrowDown className="h-3 w-3" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => openEditDialog(index)}
              >
                <Pencil className="h-3 w-3" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-destructive"
                onClick={() => handleRemove(index)}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editIndex !== null ? "Edit Field" : "Add Field"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="field-label">Label</Label>
              <Input
                id="field-label"
                value={fieldLabel}
                onChange={(e) => handleLabelChange(e.target.value)}
                placeholder="Field label"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="field-key">Key</Label>
              <Input
                id="field-key"
                value={fieldKey}
                onChange={(e) => setFieldKey(e.target.value)}
                placeholder="field_key"
              />
              <p className="text-xs text-muted-foreground">
                Auto-generated from label. Used as the field identifier.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="field-type">Type</Label>
              <Select
                value={fieldType}
                onValueChange={(v) => setFieldType(v as FieldDefinition["type"])}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {FIELD_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="field-required"
                checked={fieldRequired}
                onCheckedChange={setFieldRequired}
              />
              <Label htmlFor="field-required">Required</Label>
            </div>
            {(fieldType === "select" || fieldType === "multiselect") && (
              <div className="space-y-2">
                <Label htmlFor="field-options">Options (one per line)</Label>
                <Textarea
                  id="field-options"
                  value={fieldOptions}
                  onChange={(e) => setFieldOptions(e.target.value)}
                  placeholder={"Option 1\nOption 2\nOption 3"}
                  rows={4}
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSaveField}
              disabled={!fieldLabel.trim() || !fieldKey.trim()}
            >
              {editIndex !== null ? "Update" : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
