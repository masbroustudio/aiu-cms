"use client";

import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";

interface DailyRow {
  date: string;
  credits: string;
  requests: number;
}

export function UsageExportButton({ dailyData }: { dailyData: DailyRow[] }) {
  const handleExport = () => {
    const header = "Date,Requests,Credits\n";
    const rows = dailyData
      .map((row) => `${row.date},${row.requests},${row.credits}`)
      .join("\n");
    const csv = header + rows;

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "usage-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Button variant="outline" size="sm" onClick={handleExport}>
      <Download className="mr-2 h-4 w-4" />
      Export CSV
    </Button>
  );
}
