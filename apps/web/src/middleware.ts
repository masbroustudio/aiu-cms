import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { authConfig } from "@/lib/auth.config";

const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const { pathname } = req.nextUrl;

  // Admin routes that require authentication
  const isAdminRoute =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/posts") ||
    pathname.startsWith("/media") ||
    pathname.startsWith("/taxonomies") ||
    pathname.startsWith("/menus") ||
    pathname.startsWith("/comments") ||
    pathname.startsWith("/settings");

  // Protect admin routes - redirect to login if no session
  if (isAdminRoute && !req.auth) {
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
