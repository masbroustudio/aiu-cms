import { ImportExportClient } from "./import-export-client";

export default function ImportExportPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Import / Export</h1>
        <p className="mt-2 text-muted-foreground">
          Import content from WordPress or Markdown, export backups, or restore from a previous backup.
        </p>
      </div>
      <ImportExportClient />
    </div>
  );
}
