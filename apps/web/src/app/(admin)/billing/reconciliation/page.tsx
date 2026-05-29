"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, RefreshCw } from "lucide-react";

interface ReconciliationResult {
  mismatches: number;
  replays: number;
  expiredCount: number;
  walletBalance: string;
  computedBalance: string;
}

function formatCredits(n: string): string {
  return BigInt(n).toLocaleString();
}

export default function ReconciliationPage() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ReconciliationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleRun = async () => {
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/billing/reconciliation", {
        method: "POST",
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Reconciliation failed");
        return;
      }

      setResult(data);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Reconciliation</h1>
        <p className="mt-1 text-muted-foreground">
          Verify wallet balance consistency and replay missed transactions.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Run Reconciliation</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            This will recompute the wallet balance from ledger entries, replay
            any missed payment credits, and expire stale pending payments.
          </p>
          <Button onClick={handleRun} disabled={loading}>
            {loading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="mr-2 h-4 w-4" />
            )}
            Run Reconciliation
          </Button>

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {error}
            </div>
          )}
        </CardContent>
      </Card>

      {result && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Results</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Balance Match</p>
                {result.mismatches === 0 ? (
                  <Badge className="bg-green-100 text-green-800">Match</Badge>
                ) : (
                  <Badge className="bg-red-100 text-red-800">Mismatch</Badge>
                )}
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">
                  Replayed Transactions
                </p>
                <p className="text-lg font-bold">{result.replays}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">
                  Expired Payments
                </p>
                <p className="text-lg font-bold">{result.expiredCount}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Wallet Balance</p>
                <p className="text-lg font-bold">
                  {formatCredits(result.walletBalance)}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">
                  Computed Balance
                </p>
                <p className="text-lg font-bold">
                  {formatCredits(result.computedBalance)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
