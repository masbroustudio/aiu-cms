"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { importWxr, importMarkdown, importJson, exportJson, exportMarkdownAll } from "./actions";

interface ImportResult {
  success: boolean;
  message: string;
  errors: string[];
}

export function ImportExportClient() {
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);

  const wxrInputRef = useRef<HTMLInputElement>(null);
  const mdInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  async function handleWxrImport() {
    const file = wxrInputRef.current?.files?.[0];
    if (!file) return;

    setImporting(true);
    setResult(null);

    const formData = new FormData();
    formData.set("file", file);

    const res = await importWxr(formData);

    if ("error" in res) {
      setResult({ success: false, message: res.error, errors: [] });
    } else {
      setResult({
        success: true,
        message: `Imported ${res.imported} posts from WXR file.`,
        errors: res.errors,
      });
    }

    setImporting(false);
    if (wxrInputRef.current) wxrInputRef.current.value = "";
  }

  async function handleMarkdownImport() {
    const file = mdInputRef.current?.files?.[0];
    if (!file) return;

    setImporting(true);
    setResult(null);

    const formData = new FormData();
    formData.set("file", file);

    const res = await importMarkdown(formData);

    if ("error" in res) {
      setResult({ success: false, message: res.error, errors: [] });
    } else {
      setResult({
        success: true,
        message: `Imported ${res.imported} post from Markdown file.`,
        errors: res.errors,
      });
    }

    setImporting(false);
    if (mdInputRef.current) mdInputRef.current.value = "";
  }

  async function handleJsonImport() {
    const file = jsonInputRef.current?.files?.[0];
    if (!file) return;

    setImporting(true);
    setResult(null);

    const formData = new FormData();
    formData.set("file", file);

    const res = await importJson(formData);

    if ("error" in res) {
      setResult({ success: false, message: res.error, errors: [] });
    } else {
      const { imported } = res;
      const total =
        imported.taxonomies + imported.terms + imported.posts + imported.menus + imported.settings;
      setResult({
        success: true,
        message: `Imported ${total} records (${imported.posts} posts, ${imported.taxonomies} taxonomies, ${imported.terms} terms, ${imported.menus} menus, ${imported.settings} settings).`,
        errors: res.errors,
      });
    }

    setImporting(false);
    if (jsonInputRef.current) jsonInputRef.current.value = "";
  }

  async function handleJsonExport() {
    setExporting(true);
    setResult(null);

    const res = await exportJson();

    if ("error" in res) {
      setResult({ success: false, message: res.error, errors: [] });
    } else {
      // Trigger download
      const blob = new Blob([res.data], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `backup-${new Date().toISOString().split("T")[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setResult({ success: true, message: "JSON backup downloaded.", errors: [] });
    }

    setExporting(false);
  }

  async function handleMarkdownExport() {
    setExporting(true);
    setResult(null);

    const res = await exportMarkdownAll();

    if ("error" in res) {
      setResult({ success: false, message: res.error, errors: [] });
    } else {
      // Download as a single JSON file containing all markdown files
      const blob = new Blob([res.data], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `markdown-export-${new Date().toISOString().split("T")[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setResult({ success: true, message: "Markdown export downloaded.", errors: [] });
    }

    setExporting(false);
  }

  return (
    <div className="space-y-6">
      <Tabs defaultValue="import">
        <TabsList>
          <TabsTrigger value="import">Import</TabsTrigger>
          <TabsTrigger value="export">Export</TabsTrigger>
        </TabsList>

        <TabsContent value="import" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>WordPress WXR Import</CardTitle>
              <CardDescription>
                Import posts and pages from a WordPress WXR export file (.xml).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="wxr-file">WXR File (.xml)</Label>
                <Input
                  id="wxr-file"
                  type="file"
                  accept=".xml"
                  ref={wxrInputRef}
                />
              </div>
              <Button onClick={handleWxrImport} disabled={importing}>
                {importing ? "Importing..." : "Import WXR"}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Markdown Import</CardTitle>
              <CardDescription>
                Import a post from a Markdown file with YAML frontmatter (.md).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="md-file">Markdown File (.md)</Label>
                <Input
                  id="md-file"
                  type="file"
                  accept=".md"
                  ref={mdInputRef}
                />
              </div>
              <Button onClick={handleMarkdownImport} disabled={importing}>
                {importing ? "Importing..." : "Import Markdown"}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>JSON Backup Restore</CardTitle>
              <CardDescription>
                Restore a full workspace backup from a JSON file.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="json-file">JSON Backup File (.json)</Label>
                <Input
                  id="json-file"
                  type="file"
                  accept=".json"
                  ref={jsonInputRef}
                />
              </div>
              <Button onClick={handleJsonImport} disabled={importing}>
                {importing ? "Importing..." : "Restore Backup"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="export" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>JSON Backup</CardTitle>
              <CardDescription>
                Export all workspace data (posts, taxonomies, terms, menus, settings, media metadata)
                as a JSON backup file.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={handleJsonExport} disabled={exporting}>
                {exporting ? "Exporting..." : "Export as JSON Backup"}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Markdown Export</CardTitle>
              <CardDescription>
                Export all posts as Markdown files with YAML frontmatter.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={handleMarkdownExport} disabled={exporting}>
                {exporting ? "Exporting..." : "Export as Markdown"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {result && (
        <Card className={result.success ? "border-green-200" : "border-red-200"}>
          <CardContent className="pt-6">
            <p className={result.success ? "text-green-700" : "text-red-700"}>
              {result.message}
            </p>
            {result.errors.length > 0 && (
              <div className="mt-2">
                <p className="text-sm font-medium text-muted-foreground">
                  Errors ({result.errors.length}):
                </p>
                <ul className="mt-1 max-h-40 overflow-y-auto text-sm text-red-600">
                  {result.errors.slice(0, 20).map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                  {result.errors.length > 20 && (
                    <li>...and {result.errors.length - 20} more</li>
                  )}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
