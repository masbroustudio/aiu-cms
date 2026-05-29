import { prisma } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { CreditCard, Wallet, TrendingUp, AlertTriangle } from "lucide-react";

function formatCredits(n: bigint | string): string {
  const num = typeof n === "string" ? BigInt(n) : n;
  return num.toLocaleString();
}

function formatIDR(n: number | string): string {
  const num = typeof n === "string" ? Number(n) : n;
  return `Rp ${num.toLocaleString("id-ID")}`;
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case "paid":
      return "bg-green-100 text-green-800";
    case "pending":
      return "bg-yellow-100 text-yellow-800";
    case "expired":
      return "bg-gray-100 text-gray-800";
    case "failed":
      return "bg-red-100 text-red-800";
    default:
      return "";
  }
}

export default async function BillingPage() {
  const { workspaceId } = await getCurrentWorkspace();

  const wallet = await prisma.wallet.findUnique({
    where: { workspaceId },
  });

  const recentPayments = await prisma.payment.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  // Credits used this month (sum of debit ledger entries)
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  let monthlyUsage = 0n;
  if (wallet) {
    const debitEntries = await prisma.ledgerEntry.findMany({
      where: {
        walletId: wallet.id,
        type: "debit",
        createdAt: { gte: monthStart },
      },
    });
    for (const entry of debitEntries) {
      monthlyUsage += entry.amount;
    }
  }

  const balance = wallet?.balance ?? 0n;
  const threshold = wallet?.lowBalanceThreshold ?? 10000n;
  const isLowBalance = balance < threshold;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Billing</h1>
        <p className="mt-1 text-muted-foreground">
          Manage your credits, payments, and usage.
        </p>
      </div>

      {/* Balance & Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Balance</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCredits(balance)} credits
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Monthly Usage</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCredits(monthlyUsage)} credits
            </div>
            <p className="text-xs text-muted-foreground">used this month</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Payments</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{recentPayments.length}</div>
            <p className="text-xs text-muted-foreground">recent transactions</p>
          </CardContent>
        </Card>
      </div>

      {/* Low Balance Warning */}
      {isLowBalance && (
        <Card className="border-yellow-300 bg-yellow-50">
          <CardContent className="flex items-center gap-3 p-4">
            <AlertTriangle className="h-5 w-5 text-yellow-600" />
            <div>
              <p className="text-sm font-medium text-yellow-800">
                Low Balance Warning
              </p>
              <p className="text-xs text-yellow-700">
                Your balance is below the threshold of{" "}
                {formatCredits(threshold)} credits. Top up to avoid
                service interruption.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Actions */}
      <div className="flex gap-3">
        <Link
          href="/billing/topup"
          className={buttonVariants({ variant: "default" })}
        >
          <CreditCard className="mr-2 h-4 w-4" />
          Top Up
        </Link>
        <Link
          href="/billing/history"
          className={buttonVariants({ variant: "outline" })}
        >
          History
        </Link>
        <Link
          href="/billing/usage"
          className={buttonVariants({ variant: "outline" })}
        >
          Usage
        </Link>
      </div>

      {/* Recent Payments */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recent Payments</CardTitle>
        </CardHeader>
        <CardContent>
          {recentPayments.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No payments yet. Top up to get started.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="pb-2 font-medium">Date</th>
                    <th className="pb-2 font-medium">Credits</th>
                    <th className="pb-2 font-medium">Amount</th>
                    <th className="pb-2 font-medium">Status</th>
                    <th className="pb-2 font-medium">Channel</th>
                  </tr>
                </thead>
                <tbody>
                  {recentPayments.map((payment) => (
                    <tr key={payment.id} className="border-b last:border-0">
                      <td className="py-2">
                        {payment.createdAt.toLocaleDateString()}
                      </td>
                      <td className="py-2">
                        {formatCredits(payment.credits)}
                      </td>
                      <td className="py-2">
                        {formatIDR(Number(payment.amount))}
                      </td>
                      <td className="py-2">
                        <Badge
                          variant="secondary"
                          className={statusBadgeClass(payment.status)}
                        >
                          {payment.status}
                        </Badge>
                      </td>
                      <td className="py-2">{payment.channel ?? "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
