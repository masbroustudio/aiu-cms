import { prisma } from "@aiu/db";
import { getCurrentWorkspace } from "@/lib/workspace";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { notFound } from "next/navigation";
import { ReceiptPrintButton } from "./receipt-print-button";

function formatCredits(n: bigint | string): string {
  const num = typeof n === "string" ? BigInt(n) : n;
  return num.toLocaleString();
}

function formatIDR(n: number | string): string {
  const num = typeof n === "string" ? Number(n) : n;
  return `Rp ${num.toLocaleString("id-ID")}`;
}

export default async function ReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { workspaceId, workspace } = await getCurrentWorkspace();
  const { id } = await params;

  const payment = await prisma.payment.findFirst({
    where: { id, workspaceId, status: "paid" },
    include: { tokenPackage: { select: { name: true } } },
  });

  if (!payment) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <h1 className="text-3xl font-bold">Payment Receipt</h1>
        <ReceiptPrintButton />
      </div>

      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle className="text-lg">Payment Receipt</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-muted-foreground">Workspace</p>
              <p className="font-medium">{workspace.name}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Date</p>
              <p className="font-medium">
                {payment.paidAt
                  ? payment.paidAt.toLocaleDateString()
                  : payment.createdAt.toLocaleDateString()}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Package</p>
              <p className="font-medium">
                {payment.tokenPackage?.name || "Custom Top-up"}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Credits</p>
              <p className="font-medium">{formatCredits(payment.credits)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Amount</p>
              <p className="font-medium">
                {formatIDR(Number(payment.amount))}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Status</p>
              <Badge className="bg-green-100 text-green-800">Paid</Badge>
            </div>
            <div className="col-span-2">
              <p className="text-muted-foreground">Reference</p>
              <p className="font-mono text-xs">
                {payment.xenditInvoiceId || payment.externalId}
              </p>
            </div>
            {payment.channel && (
              <div>
                <p className="text-muted-foreground">Payment Channel</p>
                <p className="font-medium">{payment.channel}</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
