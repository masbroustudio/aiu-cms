import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { CheckCircle } from "lucide-react";

export default function BillingSuccessPage() {
  return (
    <div className="flex items-center justify-center py-12">
      <Card className="w-full max-w-md">
        <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
          <CheckCircle className="h-12 w-12 text-green-600" />
          <h1 className="text-2xl font-bold">Payment Successful</h1>
          <p className="text-muted-foreground">
            Your payment is being processed. Credits will be added to your
            balance shortly once the payment is confirmed.
          </p>
          <Link
            href="/billing"
            className={buttonVariants({ variant: "default" })}
          >
            Back to Billing
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
