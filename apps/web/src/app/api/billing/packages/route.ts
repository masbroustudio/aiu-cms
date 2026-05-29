import { NextResponse } from "next/server";
import { getCurrentWorkspace } from "@/lib/workspace";
import { prisma } from "@aiu/db";

export async function GET() {
  try {
    await getCurrentWorkspace();

    const packages = await prisma.tokenPackage.findMany({
      where: { active: true },
      orderBy: { priceAmount: "asc" },
    });

    const serialized = packages.map((pkg) => ({
      id: pkg.id,
      name: pkg.name,
      credits: pkg.credits.toString(),
      priceAmount: Number(pkg.priceAmount),
      currency: pkg.currency,
    }));

    return NextResponse.json({ packages: serialized });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Internal server error";
    const status = message.includes("Not authenticated") ? 401 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
