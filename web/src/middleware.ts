import { NextResponse, type NextRequest } from "next/server";

/**
 * CORS for the public /api/v1 surface (consumed by the CareCompass mobile app and
 * the Expo web preview). The API is stateless and cookie-free, so a wildcard origin
 * is safe; requests are still rate-limited per IP inside each route.
 */
export function middleware(req: NextRequest) {
  const origin = req.headers.get("origin") ?? "*";
  const isPreflight = req.method === "OPTIONS";

  if (isPreflight) {
    return new NextResponse(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "86400",
        Vary: "Origin",
      },
    });
  }

  const res = NextResponse.next();
  res.headers.set("Access-Control-Allow-Origin", origin);
  res.headers.set("Vary", "Origin");
  return res;
}

export const config = { matcher: "/api/v1/:path*" };
