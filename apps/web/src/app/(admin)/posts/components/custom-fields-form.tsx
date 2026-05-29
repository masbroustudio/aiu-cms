"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { FieldDefinition } from "@/app/(admin)/settings/content-types/actions";

interface CustomFieldsFormProps {
  fields: FieldDefinition[];
  values: Record<string, unknown>;
  onChange: (values: Record<string, unknown>) => void;
}

export function CustomFieldsForm({ fields, values, onChange }: CustomFieldsFormProps) {
  const updateValue = (key: string, value: unknown) => {
    onChange({ ...values, [key]: value });
  };

  const toggleMultiSelect = (key: string, option: string, checked: boolean) => {
    const current = (values[key] as string[]) || [];
    if (checked) {
      updateValue(key, [...current, option]);
    } else {
      updateValue(key, current.filter((v) => v !== option));
    }
  };

  if (fields.length === 0) return null;

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold">Custom Fields</h3>
      {fields.map((field) => (
        <div key={field.key} className="space-y-2">
          <Label htmlFor={`cf-${field.key}`}>
            {field.label}
            {field.required && <span className="ml-1 text-destructive">*</span>}
          </Label>

          {field.type === "text" && (
            <Input
              id={`cf-${field.key}`}
              value={(values[field.key] as string) || ""}
              onChange={(e) => updateValue(field.key, e.target.value)}
              placeholder={field.label}
            />
          )}

          {field.type === "textarea" && (
            <Textarea
              id={`cf-${field.key}`}
              value={(values[field.key] as string) || ""}
              onChange={(e) => updateValue(field.key, e.target.value)}
              placeholder={field.label}
              rows={3}
            />
          )}

          {field.type === "richtext" && (
            <Textarea
              id={`cf-${field.key}`}
              value={(values[field.key] as string) || ""}
              onChange={(e) => updateValue(field.key, e.target.value)}
              placeholder={field.label}
              rows={6}
            />
          )}

          {field.type === "number" && (
            <Input
              id={`cf-${field.key}`}
              type="number"
              value={(values[field.key] as string) || ""}
              onChange={(e) => updateValue(field.key, e.target.value)}
              placeholder={field.label}
            />
          )}

          {field.type === "boolean" && (
            <div className="flex items-center gap-2">
              <Switch
                id={`cf-${field.key}`}
                checked={(values[field.key] as boolean) || false}
                onCheckedChange={(checked) => updateValue(field.key, checked)}
              />
              <Label htmlFor={`cf-${field.key}`} className="text-sm font-normal">
                {field.label}
              </Label>
            </div>
          )}

          {field.type === "date" && (
            <Input
              id={`cf-${field.key}`}
              type="date"
              value={(values[field.key] as string) || ""}
              onChange={(e) => updateValue(field.key, e.target.value)}
            />
          )}

          {field.type === "select" && (
            <Select
              value={(values[field.key] as string) || ""}
              onValueChange={(v) => updateValue(field.key, v)}
            >
              <SelectTrigger>
                <SelectValue placeholder={`Select ${field.label}`} />
              </SelectTrigger>
              <SelectContent>
                {field.options?.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {field.type === "multiselect" && (
            <div className="space-y-2">
              {field.options?.map((option) => {
                const currentValues = (values[field.key] as string[]) || [];
                return (
                  <div key={option} className="flex items-center gap-2">
                    <Checkbox
                      id={`cf-${field.key}-${option}`}
                      checked={currentValues.includes(option)}
                      onCheckedChange={(checked) =>
                        toggleMultiSelect(field.key, option, checked === true)
                      }
                    />
                    <Label
                      htmlFor={`cf-${field.key}-${option}`}
                      className="text-sm font-normal"
                    >
                      {option}
                    </Label>
                  </div>
                );
              })}
            </div>
          )}

          {field.type === "media" && (
            <Button type="button" variant="outline" size="sm">
              Select Media
            </Button>
          )}

          {field.type === "media_multiple" && (
            <Button type="button" variant="outline" size="sm">
              Select Media
            </Button>
          )}

          {field.type === "url" && (
            <Input
              id={`cf-${field.key}`}
              type="url"
              value={(values[field.key] as string) || ""}
              onChange={(e) => updateValue(field.key, e.target.value)}
              placeholder="https://..."
            />
          )}

          {field.type === "email" && (
            <Input
              id={`cf-${field.key}`}
              type="email"
              value={(values[field.key] as string) || ""}
              onChange={(e) => updateValue(field.key, e.target.value)}
              placeholder="email@example.com"
            />
          )}

          {field.type === "color" && (
            <Input
              id={`cf-${field.key}`}
              type="color"
              value={(values[field.key] as string) || "#000000"}
              onChange={(e) => updateValue(field.key, e.target.value)}
              className="h-10 w-20 p-1"
            />
          )}
        </div>
      ))}
    </div>
  );
}
