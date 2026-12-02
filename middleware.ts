import { NextResponse } from "next/server";

/**
 * Adds baseline security headers across all responses.
 * Citizen and authority session cookies are issued and HMAC-signed in Node.js API routes.
 */
export function middleware() {
  const response = NextResponse.next();
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
