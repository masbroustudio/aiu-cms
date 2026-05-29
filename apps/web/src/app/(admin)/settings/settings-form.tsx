"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { saveSetting } from "./actions";

interface SettingsFormProps {
  initialSettings: Record<string, unknown>;
}

export function SettingsForm({ initialSettings }: SettingsFormProps) {
  const [siteName, setSiteName] = useState(
    (initialSettings.site_name as string) || ""
  );
  const [tagline, setTagline] = useState(
    (initialSettings.tagline as string) || ""
  );
  const [description, setDescription] = useState(
    (initialSettings.description as string) || ""
  );
  const [brandVoice, setBrandVoice] = useState(
    (initialSettings.brand_voice as string) || ""
  );
  const [glossary, setGlossary] = useState(
    initialSettings.glossary
      ? JSON.stringify(initialSettings.glossary, null, 2)
      : ""
  );
  const [defaultAiModel, setDefaultAiModel] = useState(
    (initialSettings.default_ai_model as string) || ""
  );
  const [postsPerPage, setPostsPerPage] = useState(
    (initialSettings.posts_per_page as number) || 10
  );
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      const settings: Record<string, unknown> = {
        site_name: siteName,
        tagline: tagline,
        description: description,
        brand_voice: brandVoice,
        default_ai_model: defaultAiModel,
        posts_per_page: postsPerPage,
      };

      // Parse glossary as JSON if non-empty
      if (glossary.trim()) {
        try {
          settings.glossary = JSON.parse(glossary);
        } catch {
          toast.error("Glossary must be valid JSON");
          setSaving(false);
          return;
        }
      } else {
        settings.glossary = null;
      }

      for (const [key, value] of Object.entries(settings)) {
        const result = await saveSetting(key, value);
        if ("error" in result) {
          toast.error(`Failed to save ${key}: ${result.error}`);
          setSaving(false);
          return;
        }
      }

      toast.success("Settings saved successfully");
    } catch {
      toast.error("An unexpected error occurred");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Site Configuration</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="site_name">Site Name</Label>
          <Input
            id="site_name"
            value={siteName}
            onChange={(e) => setSiteName(e.target.value)}
            placeholder="My Awesome Site"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="tagline">Tagline</Label>
          <Input
            id="tagline"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="A brief tagline for your site"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe your site..."
            rows={3}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="brand_voice">Brand Voice</Label>
          <Textarea
            id="brand_voice"
            value={brandVoice}
            onChange={(e) => setBrandVoice(e.target.value)}
            placeholder="Describe the tone and style for AI-generated content..."
            rows={3}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="glossary">Glossary (JSON format)</Label>
          <Textarea
            id="glossary"
            value={glossary}
            onChange={(e) => setGlossary(e.target.value)}
            placeholder='{"term": "definition", ...}'
            rows={4}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="default_ai_model">Default AI Model</Label>
          <Input
            id="default_ai_model"
            value={defaultAiModel}
            onChange={(e) => setDefaultAiModel(e.target.value)}
            placeholder="gpt-4o"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="posts_per_page">Posts Per Page</Label>
          <Input
            id="posts_per_page"
            type="number"
            min={1}
            max={100}
            value={postsPerPage}
            onChange={(e) => setPostsPerPage(parseInt(e.target.value) || 10)}
          />
        </div>

        <Button onClick={handleSave} disabled={saving}>
          {saving ? "Saving..." : "Save Settings"}
        </Button>
      </CardContent>
    </Card>
  );
}
