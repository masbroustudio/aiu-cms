import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import GitHub from "next-auth/providers/github";
import { verify } from "@node-rs/argon2";
import { prisma } from "@aiu/db";
import { authConfig } from "./auth.config";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

const nextAuth = NextAuth({
  ...authConfig,
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
    GitHub({
      clientId: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
    }),
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email as string | undefined;
        const password = credentials?.password as string | undefined;

        if (!email || !password) return null;

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user || !user.passwordHash) return null;

        const valid = await verify(user.passwordHash, password);
        if (!valid) return null;

        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ user, account }) {
      if (!account || account.provider === "credentials") {
        return true;
      }

      // OAuth sign in - handle user creation / account linking
      const email = user.email;
      if (!email) return false;

      const existingUser = await prisma.user.findUnique({
        where: { email },
        include: { accounts: true },
      });

      if (existingUser) {
        // Check if this OAuth account is already linked
        const linked = existingUser.accounts.find(
          (a) =>
            a.provider === account.provider &&
            a.providerAccountId === account.providerAccountId
        );
        if (!linked) {
          // Link the account to the existing user
          await prisma.account.create({
            data: {
              userId: existingUser.id,
              type: account.type,
              provider: account.provider,
              providerAccountId: account.providerAccountId,
              refresh_token: account.refresh_token as string | undefined,
              access_token: account.access_token as string | undefined,
              expires_at: account.expires_at as number | undefined,
              token_type: account.token_type as string | undefined,
              scope: account.scope as string | undefined,
              id_token: account.id_token as string | undefined,
              session_state: account.session_state as string | undefined,
            },
          });
        }
        // Update the user object so JWT callback gets the correct id
        user.id = existingUser.id;
        return true;
      }

      // New user - create user, workspace, wallet, and grant in a transaction
      const name = user.name || email.split("@")[0] || "User";
      const baseSlug = slugify(name) || `workspace-${Date.now()}`;
      const signupCredits = parseInt(
        process.env.SIGNUP_FREE_CREDITS || "50000",
        10
      );

      let newUser;
      let attempts = 0;
      const maxAttempts = 3;

      while (attempts < maxAttempts) {
        const slug = attempts === 0 ? baseSlug : `${baseSlug}-${Date.now()}`;
        attempts++;

        try {
          newUser = await prisma.$transaction(async (tx) => {
            const createdUser = await tx.user.create({
              data: { email: email as string, name },
            });

            await tx.account.create({
              data: {
                userId: createdUser.id,
                type: account.type,
                provider: account.provider,
                providerAccountId: account.providerAccountId,
                refresh_token: account.refresh_token as string | undefined,
                access_token: account.access_token as string | undefined,
                expires_at: account.expires_at as number | undefined,
                token_type: account.token_type as string | undefined,
                scope: account.scope as string | undefined,
                id_token: account.id_token as string | undefined,
                session_state: account.session_state as string | undefined,
              },
            });

            const workspace = await tx.workspace.create({
              data: {
                name: `${name}'s Workspace`,
                slug,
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
                userId: createdUser.id,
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
                idempotencyKey: `signup_grant_${createdUser.id}`,
              },
            });

            return createdUser;
          });
          break; // Transaction succeeded
        } catch (txError: unknown) {
          // If it's a unique constraint violation on slug, retry with a timestamp suffix
          if (
            txError instanceof Error &&
            "code" in txError &&
            (txError as { code: string }).code === "P2002"
          ) {
            if (attempts >= maxAttempts) {
              return false;
            }
            continue;
          }
          throw txError;
        }
      }

      if (!newUser) return false;
      user.id = newUser.id;
      return true;
    },
  },
});

export const handlers: typeof nextAuth.handlers = nextAuth.handlers;
export const signIn: typeof nextAuth.signIn = nextAuth.signIn;
export const signOut: typeof nextAuth.signOut = nextAuth.signOut;
export const auth: typeof nextAuth.auth = nextAuth.auth;
