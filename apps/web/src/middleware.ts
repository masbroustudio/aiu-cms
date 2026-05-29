import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { authConfig } from "@/lib/auth.config";

const { auth } = NextAuth(authConfig);

/**
 * Public routes that do not require authentication.
 * Everything NOT listed here requires a valid session.
 */
const PUBLIC_EXACT_PATHS = new Set(["/", "/login", "/signup"]);

const PUBLIC_PREFIX_PATHS = [
  "/blog",
  "/api/health",
  "/api/auth/",
  "/api/webhooks/",
];

/**
 * Checks whether the given pathname is a public route
 * that should be accessible without authentication.
 */
export function isPublicRoute(pathname: string): boolean {
  // Check exact matches
  if (PUBLIC_EXACT_PATHS.has(pathname)) {
    return true;
  }

  // Check prefix matches
  for (const prefix of PUBLIC_PREFIX_PATHS) {
    if (pathname === prefix || pathname.startsWith(prefix)) {
      return true;
    }
  }

  return false;
}

export default auth((req) => {
  const { pathname } = req.nextUrl;

  // Allow public routes without authentication
  if (isPublicRoute(pathname)) {
    return NextResponse.next();
  }

  // Everything else requires authentication
  if (!req.auth) {
    const loginUrl = new URL("/login", req.nextUrl.origin);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}) as (req: NextRequest) => Promise<NextResponse>;

export const config = {
  matcher: [
    // Match all routes except static files and _next internal
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
