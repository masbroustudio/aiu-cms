import { prisma } from "@aiu/db";
import { TopupClient } from "./topup-client";

export default async function TopupPage() {
  const packages = await prisma.tokenPackage.findMany({
    where: { active: true },
    orderBy: { priceAmount: "asc" },
  });

  const serializedPackages = packages.map((pkg) => ({
    id: pkg.id,
    name: pkg.name,
    credits: pkg.credits.toString(),
    priceAmount: Number(pkg.priceAmount),
    currency: pkg.currency,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Top Up Credits</h1>
        <p className="mt-1 text-muted-foreground">
          Choose a package or enter a custom amount.
        </p>
      </div>

      <TopupClient packages={serializedPackages} />
    </div>
  );
}
