import { prisma } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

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

const PAGE_SIZE = 20;

export default async function PaymentHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; status?: string }>;
}) {
  const { workspaceId } = await getCurrentWorkspace();
  const params = await searchParams;
  const page = Math.max(1, parseInt(params.page || "1", 10));
  const statusFilter = params.status || undefined;

  const where: Record<string, unknown> = { workspaceId };
  if (statusFilter) {
    where.status = statusFilter;
  }

  const [payments, total] = await Promise.all([
    prisma.payment.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { tokenPackage: { select: { name: true } } },
    }),
    prisma.payment.count({ where }),
  ]);

  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Payment History</h1>
        <p className="mt-1 text-muted-foreground">
          View all your payment transactions.
        </p>
      </div>

      {/* Status Filter */}
      <div className="flex gap-2">
        {[
          { label: "All", value: "" },
          { label: "Paid", value: "paid" },
          { label: "Pending", value: "pending" },
          { label: "Expired", value: "expired" },
          { label: "Failed", value: "failed" },
        ].map((filter) => (
          <Link
            key={filter.value}
            href={`/billing/history${filter.value ? `?status=${filter.value}` : ""}`}
            className={buttonVariants({
              variant:
                (statusFilter || "") === filter.value ? "default" : "outline",
              size: "sm",
            })}
          >
            {filter.label}
          </Link>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            Payments ({total} total)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {payments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No payments found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="pb-2 font-medium">Date</th>
                    <th className="pb-2 font-medium">Description</th>
                    <th className="pb-2 font-medium">Amount</th>
                    <th className="pb-2 font-medium">Credits</th>
                    <th className="pb-2 font-medium">Status</th>
                    <th className="pb-2 font-medium">Channel</th>
                    <th className="pb-2 font-medium"></th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id} className="border-b last:border-0">
                      <td className="py-2">
                        {payment.createdAt.toLocaleDateString()}
                      </td>
                      <td className="py-2">
                        {payment.tokenPackage?.name || "Custom top-up"}
                      </td>
                      <td className="py-2">
                        {formatIDR(Number(payment.amount))}
                      </td>
                      <td className="py-2">
                        {formatCredits(payment.credits)}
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
                      <td className="py-2">
                        {payment.status === "paid" && (
                          <Link
                            href={`/billing/receipt/${payment.id}`}
                            className="text-xs text-blue-600 hover:underline"
                          >
                            Receipt
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </p>
              <div className="flex gap-2">
                {page > 1 && (
                  <Link
                    href={`/billing/history?page=${page - 1}${statusFilter ? `&status=${statusFilter}` : ""}`}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    Previous
                  </Link>
                )}
                {page < totalPages && (
                  <Link
                    href={`/billing/history?page=${page + 1}${statusFilter ? `&status=${statusFilter}` : ""}`}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    Next
                  </Link>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
