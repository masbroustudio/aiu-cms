"use server";

import { hash } from "@node-rs/argon2";
import { prisma } from "@aiu/db";
import { signIn } from "@/lib/auth";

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

  if (!name || !email || !password) {
    return { error: "All fields are required" };
  }

  if (password.length < 8) {
    return { error: "Password must be at least 8 characters" };
  }

  // Check if user already exists
  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    return { error: "An account with this email already exists" };
  }

  const passwordHash = await hash(password);
  const slug = slugify(name) || `workspace-${Date.now()}`;

  // Check if slug is taken and append suffix if needed
  const existingWorkspace = await prisma.workspace.findUnique({ where: { slug } });
  const finalSlug = existingWorkspace ? `${slug}-${Date.now()}` : slug;

  const signupCredits = parseInt(process.env.SIGNUP_FREE_CREDITS || "50000", 10);

  // Create user, workspace, role, UserWorkspace, wallet, and ledger entry
  const user = await prisma.user.create({
    data: {
      email,
      name,
      passwordHash,
    },
  });

  const workspace = await prisma.workspace.create({
    data: {
      name: `${name}'s Workspace`,
      slug: finalSlug,
    },
  });

  // Create or find owner role for the workspace
  const ownerRole = await prisma.role.create({
    data: {
      workspaceId: workspace.id,
      name: "Owner",
      permissions: ["*"],
    },
  });

  // Link user to workspace with owner role
  await prisma.userWorkspace.create({
    data: {
      userId: user.id,
      workspaceId: workspace.id,
      roleId: ownerRole.id,
    },
  });

  // Create wallet for workspace
  const wallet = await prisma.wallet.create({
    data: {
      workspaceId: workspace.id,
      balance: BigInt(signupCredits),
    },
  });

  // Create signup grant ledger entry
  await prisma.ledgerEntry.create({
    data: {
      walletId: wallet.id,
      type: "grant",
      amount: BigInt(signupCredits),
      balanceAfter: BigInt(signupCredits),
      reason: "signup_grant",
      idempotencyKey: `signup_grant_${user.id}`,
    },
  });

  // Sign in the user after creation
  await signIn("credentials", {
    email,
    password,
    redirectTo: "/dashboard",
  });

  return { success: true };
}
