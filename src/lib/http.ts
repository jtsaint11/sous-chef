import { NextResponse } from "next/server";

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const APP_HOSTS = new Set(["passataapp.com", "www.passataapp.com", "sous-chef.apps.grok.bot"]);

function originHost(origin: string) {
  try {
    return new URL(origin).host.toLowerCase();
  } catch {
    return "";
  }
}

function requestHost(req: Request) {
  const forwarded = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwarded || req.headers.get("host") || "";
  if (host) return host.toLowerCase();
  try {
    return new URL(req.url).host.toLowerCase();
  } catch {
    return "";
  }
}

function originAllowed(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || origin === "null") return false;
  const from = originHost(origin);
  if (!from) return false;
  const hostname = from.split(":")[0] ?? "";
  if (APP_HOSTS.has(from) || APP_HOSTS.has(hostname)) return true;
  if (hostname === "localhost" || hostname === "127.0.0.1") return true;
  return from === requestHost(req);
}

export function assertSameOrigin(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  if (/^Bearer [a-f0-9]{64}$/i.test(auth.trim())) return;
  const site = req.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") return;
  // Published hosts rewrite Host to the provider address, so a custom-domain
  // Origin cannot be required to equal x-forwarded-host.
  if ((site == null || site === "same-site") && originAllowed(req)) return;
  throw new HttpError(403, "That request was refused.");
}

export function jsonError(error: unknown) {
  if (error instanceof HttpError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error instanceof Error ? error.message : "request failed");
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

export const sessionCookie = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: Boolean(process.env.CURSOR_APP_ID),
  path: "/",
  maxAge: 60 * 60 * 24 * 30,
};

export function sessionCookieFor(req: Request) {
  const forwarded = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const https = forwarded === "https" || new URL(req.url).protocol === "https:";
  return { ...sessionCookie, secure: https || sessionCookie.secure };
}

export function safeNext(raw: string | null | undefined) {
  if (!raw || !/^\/(?!\/)[A-Za-z0-9/?=&_.~%-]*$/.test(raw)) return "/";
  if (raw === "/sign-in" || raw === "/sign-up" || raw === "/login" || raw === "/signup" || raw.startsWith("/sign-in?") || raw.startsWith("/sign-up?")) return "/";
  return raw;
}
