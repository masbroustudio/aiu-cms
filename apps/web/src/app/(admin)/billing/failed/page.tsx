import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { XCircle } from "lucide-react";

export default function BillingFailedPage() {
  return (
    <div className="flex items-center justify-center py-12">
      <Card className="w-full max-w-md">
        <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
          <XCircle className="h-12 w-12 text-red-600" />
          <h1 className="text-2xl font-bold">Payment Failed</h1>
          <p className="text-muted-foreground">
            Your payment failed or was cancelled. No credits have been charged.
          </p>
          <div className="flex gap-3">
            <Link
              href="/billing/topup"
              className={buttonVariants({ variant: "default" })}
            >
              Try Again
            </Link>
            <Link
              href="/billing"
              className={buttonVariants({ variant: "outline" })}
            >
              Back to Billing
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
