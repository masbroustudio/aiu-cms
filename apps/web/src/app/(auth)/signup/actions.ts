"use server";

import { hash } from "@node-rs/argon2";
import { Prisma, prisma } from "@aiu/db";
import { signIn } from "@/lib/auth";
import { signupSchema } from "@/lib/validations";
import { queueEmail } from "@/lib/email";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function signupAction(formData: FormData) {
  const name = formData.get("name") as string;
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  // Validate input with Zod
  const parsed = signupSchema.safeParse({ name, email, password });
  if (!parsed.success) {
    const firstError = parsed.error.errors[0];
    return { error: firstError?.message || "Validation failed" };
  }

  if (!name || !email || !password) {
    return { error: "All fields are required" };
  }

  // Check if user already exists
  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    return { error: "An account with this email already exists" };
  }

  const passwordHash = await hash(password);
  const slug = slugify(name) || `workspace-${Date.now()}`;
  const signupCredits = parseInt(process.env.SIGNUP_FREE_CREDITS || "50000", 10);

  // Wrap all creation in a transaction for atomicity.
  // Retry with a suffix if the workspace slug collides (P2002 unique constraint).
  let attempts = 0;
  const maxAttempts = 3;

  while (attempts < maxAttempts) {
    const finalSlug = attempts === 0 ? slug : `${slug}-${Date.now()}`;
    attempts++;

    try {
      await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email,
            name,
            passwordHash,
          },
        });

        const workspace = await tx.workspace.create({
          data: {
            name: `${name}'s Workspace`,
            slug: finalSlug,
          },
        });

        const ownerRole = await tx.role.create({
          data: {
            workspaceId: workspace.id,
            name: "Owner",
            permissions: ["*"],
          },
        });

        await tx.userWorkspace.create({
          data: {
            userId: user.id,
            workspaceId: workspace.id,
            roleId: ownerRole.id,
          },
        });

        const wallet = await tx.wallet.create({
          data: {
            workspaceId: workspace.id,
            balance: BigInt(signupCredits),
          },
        });

        await tx.ledgerEntry.create({
          data: {
            walletId: wallet.id,
            type: "grant",
            amount: BigInt(signupCredits),
            balanceAfter: BigInt(signupCredits),
            reason: "signup_grant",
            idempotencyKey: `signup_grant_${user.id}`,
          },
        });
      });

      // Transaction succeeded, break out of retry loop
      break;
    } catch (error: unknown) {
      // If it's a unique constraint violation on slug, retry with a new suffix
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        const target = error.meta?.target;
        if (Array.isArray(target) && target.includes("slug")) {
          if (attempts >= maxAttempts) {
            return { error: "Could not create workspace. Please try a different name." };
          }
          continue;
        }
      }
      // Re-throw any other error
      throw error;
    }
  }

  // Queue welcome email
  try {
    const verifyUrl = `${process.env.APP_URL || "http://localhost:3000"}/dashboard`;
    await queueEmail("welcome", email, { name, verifyUrl });
  } catch {
    // Don't block signup if email queue fails
  }

  // Sign in the user after creation
  await signIn("credentials", {
    email,
    password,
    redirectTo: "/dashboard",
  });

  return { success: true };
}
