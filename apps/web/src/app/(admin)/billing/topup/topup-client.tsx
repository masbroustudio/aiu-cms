"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";

interface PackageData {
  id: string;
  name: string;
  credits: string;
  priceAmount: number;
  currency: string;
}

function formatCredits(n: string): string {
  return BigInt(n).toLocaleString();
}

function formatIDR(n: number): string {
  return `Rp ${n.toLocaleString("id-ID")}`;
}

export function TopupClient({ packages }: { packages: PackageData[] }) {
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [customAmount, setCustomAmount] = useState("");

  const handleBuyPackage = async (packageId: string) => {
    setLoading(packageId);
    setError(null);

    try {
      const res = await fetch("/api/billing/topup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packageId }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to create invoice");
        return;
      }

      window.location.href = data.invoiceUrl;
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(null);
    }
  };

  const handleCustomTopup = async () => {
    const amount = parseInt(customAmount, 10);
    if (isNaN(amount) || amount <= 0) {
      setError("Please enter a valid amount");
      return;
    }

    setLoading("custom");
    setError(null);

    try {
      const res = await fetch("/api/billing/topup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to create invoice");
        return;
      }

      window.location.href = data.invoiceUrl;
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="space-y-8">
      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Package Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {packages.map((pkg) => (
          <Card key={pkg.id}>
            <CardHeader>
              <CardTitle className="text-lg">{pkg.name}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-2xl font-bold">
                  {formatCredits(pkg.credits)}
                </p>
                <p className="text-sm text-muted-foreground">credits</p>
              </div>
              <p className="text-lg font-semibold">
                {formatIDR(pkg.priceAmount)}
              </p>
              <Button
                className="w-full"
                onClick={() => handleBuyPackage(pkg.id)}
                disabled={loading !== null}
              >
                {loading === pkg.id ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                Buy
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Custom Amount */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Custom Amount</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="custom-amount">Amount (IDR)</Label>
            <Input
              id="custom-amount"
              type="number"
              placeholder="e.g. 100000"
              min={10000}
              max={10000000}
              value={customAmount}
              onChange={(e) => setCustomAmount(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Min: Rp 10.000 - Max: Rp 10.000.000
            </p>
          </div>
          <Button
            onClick={handleCustomTopup}
            disabled={loading !== null || !customAmount}
          >
            {loading === "custom" ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : null}
            Top Up
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
