"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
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

export function BillingSettingsClient({
  lowBalanceThreshold,
  monthlyCap,
  packages,
}: {
  lowBalanceThreshold: string;
  monthlyCap: string | null;
  packages: PackageData[];
}) {
  const [threshold, setThreshold] = useState(lowBalanceThreshold);
  const [cap, setCap] = useState(monthlyCap ?? "");
  const [saving, setSaving] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [grantAmount, setGrantAmount] = useState("");
  const [grantReason, setGrantReason] = useState("");
  const [granting, setGranting] = useState(false);
  const [grantMessage, setGrantMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSaveSettings = async () => {
    setSaving(true);
    setSettingsMessage(null);

    try {
      const res = await fetch("/api/billing/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lowBalanceThreshold: parseInt(threshold, 10),
          monthlyCap: cap ? parseInt(cap, 10) : null,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setSettingsMessage({ type: "error", text: data.error || "Failed to save" });
        return;
      }

      setSettingsMessage({ type: "success", text: "Settings saved successfully" });
    } catch {
      setSettingsMessage({ type: "error", text: "Something went wrong" });
    } finally {
      setSaving(false);
    }
  };

  const handleGrant = async () => {
    const amount = parseInt(grantAmount, 10);
    if (isNaN(amount) || amount <= 0) {
      setGrantMessage({ type: "error", text: "Please enter a valid amount" });
      return;
    }
    if (!grantReason.trim()) {
      setGrantMessage({ type: "error", text: "Reason is required" });
      return;
    }

    setGranting(true);
    setGrantMessage(null);

    try {
      const res = await fetch("/api/billing/grant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, reason: grantReason.trim() }),
      });

      const data = await res.json();

      if (!res.ok) {
        setGrantMessage({ type: "error", text: data.error || "Failed to grant credits" });
        return;
      }

      setGrantMessage({
        type: "success",
        text: `Granted ${amount.toLocaleString()} credits. New balance: ${BigInt(data.newBalance).toLocaleString()}`,
      });
      setGrantAmount("");
      setGrantReason("");
    } catch {
      setGrantMessage({ type: "error", text: "Something went wrong" });
    } finally {
      setGranting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Settings Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Billing Thresholds</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="threshold">Low Balance Threshold (credits)</Label>
            <Input
              id="threshold"
              type="number"
              min={0}
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              A warning will appear when balance falls below this value.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="cap">Monthly Cap (credits, optional)</Label>
            <Input
              id="cap"
              type="number"
              min={0}
              placeholder="Leave empty for no cap"
              value={cap}
              onChange={(e) => setCap(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Usage will be blocked when this monthly limit is reached.
            </p>
          </div>
          <Button onClick={handleSaveSettings} disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Settings
          </Button>
          {settingsMessage && (
            <p
              className={`text-sm ${
                settingsMessage.type === "success"
                  ? "text-green-600"
                  : "text-red-600"
              }`}
            >
              {settingsMessage.text}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Grant Credits */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Grant Credits</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="grant-amount">Amount (credits)</Label>
            <Input
              id="grant-amount"
              type="number"
              min={1}
              placeholder="e.g. 10000"
              value={grantAmount}
              onChange={(e) => setGrantAmount(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="grant-reason">Reason</Label>
            <Textarea
              id="grant-reason"
              placeholder="e.g. Promotional credits for new customer"
              value={grantReason}
              onChange={(e) => setGrantReason(e.target.value)}
            />
          </div>
          <Button onClick={handleGrant} disabled={granting}>
            {granting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Grant Credits
          </Button>
          {grantMessage && (
            <p
              className={`text-sm ${
                grantMessage.type === "success"
                  ? "text-green-600"
                  : "text-red-600"
              }`}
            >
              {grantMessage.text}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Token Packages (read-only) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Token Packages</CardTitle>
        </CardHeader>
        <CardContent>
          {packages.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No token packages configured.
            </p>
          ) : (
            <div className="space-y-3">
              {packages.map((pkg) => (
                <div
                  key={pkg.id}
                  className="flex items-center justify-between rounded-md border p-3"
                >
                  <div>
                    <p className="font-medium">{pkg.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatCredits(pkg.credits)} credits
                    </p>
                  </div>
                  <Badge variant="outline">{formatIDR(pkg.priceAmount)}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
