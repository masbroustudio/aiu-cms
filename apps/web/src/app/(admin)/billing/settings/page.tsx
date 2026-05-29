import { prisma } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { hasPermission } from "@/lib/rbac";
import { redirect } from "next/navigation";
import { BillingSettingsClient } from "./billing-settings-client";

export default async function BillingSettingsPage() {
  const ctx = await getCurrentWorkspace();

  if (
    !hasPermission(ctx.permissions, "settings:manage") &&
    !hasPermission(ctx.permissions, "*")
  ) {
    redirect("/billing");
  }

  const wallet = await prisma.wallet.findUnique({
    where: { workspaceId: ctx.workspaceId },
  });

  const packages = await prisma.tokenPackage.findMany({
    where: { active: true },
    orderBy: { priceAmount: "asc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Billing Settings</h1>
        <p className="mt-1 text-muted-foreground">
          Configure billing thresholds, caps, and manage credits.
        </p>
      </div>

      <BillingSettingsClient
        lowBalanceThreshold={wallet?.lowBalanceThreshold.toString() ?? "10000"}
        monthlyCap={wallet?.monthlyCap?.toString() ?? null}
        packages={packages.map((pkg) => ({
          id: pkg.id,
          name: pkg.name,
          credits: pkg.credits.toString(),
          priceAmount: Number(pkg.priceAmount),
          currency: pkg.currency,
        }))}
      />
    </div>
  );
}
