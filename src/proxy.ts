import { NextResponse, type NextRequest } from "next/server";
import { COOKIE } from "@/lib/auth";
import { one } from "@/lib/db";
import { ENABLE_MESSAGES } from "@/lib/flags";
import { ensureSeeded } from "@/lib/seed";

const AUTH_PAGES = new Set(["/sign-in", "/sign-up", "/login", "/signup"]);

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (isPublicAsset(pathname) || pathname.startsWith("/api/")) return NextResponse.next();

  const signedIn = await hasSession(request);
  if (AUTH_PAGES.has(pathname)) {
    if (signedIn) return NextResponse.redirect(new URL("/", request.url));
    if (pathname === "/login") return NextResponse.redirect(authUrl(request, "/sign-in"));
    if (pathname === "/signup") return NextResponse.redirect(authUrl(request, "/sign-up"));
    return NextResponse.next();
  }
  if (pathname === "/privacy" || pathname === "/terms" || pathname === "/claim") return NextResponse.next();
  if (isPublicKitchen(pathname)) return NextResponse.next();
  if (!ENABLE_MESSAGES && pathname.startsWith("/messages")) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  if (signedIn) return NextResponse.next();

  const next = `${pathname}${search}`;
  const url = request.nextUrl.clone();
  url.pathname = "/sign-in";
  url.search = `?next=${encodeURIComponent(next)}`;
  return NextResponse.redirect(url);
}

function authUrl(request: NextRequest, pathname: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  return url;
}

function isPublicKitchen(pathname: string) {
  if (/^\/u\/[a-z0-9_]{3,20}$/.test(pathname)) return true;
  if (/^\/recipes\/[a-z0-9-]{1,80}$/.test(pathname)) return true;
  if (/^\/p\/[A-Za-z0-9_-]{1,80}$/.test(pathname)) return true;
  return false;
}

function isPublicAsset(pathname: string) {
  if (pathname.startsWith("/_next/")) return true;
  if (pathname.startsWith("/images/") || pathname.startsWith("/media/")) return true;
  return /^\/(favicon|icon|apple-touch-icon|manifest|robots\.txt|sitemap\.xml)/.test(pathname) || /\.[a-z0-9]+$/i.test(pathname);
}

async function hasSession(request: NextRequest) {
  const token = request.cookies.get(COOKIE)?.value ?? "";
  if (!/^[a-f0-9]{64}$/.test(token)) return false;
  try {
    await ensureSeeded();
    const row = await one(`select 1 as ok from sessions where token = $1 and expires_at > now()`, [token]);
    return Boolean(row);
  } catch {
    return false;
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|api/|favicon|icon|apple-touch-icon|manifest|robots\\.txt|sitemap\\.xml).*)"],
};
