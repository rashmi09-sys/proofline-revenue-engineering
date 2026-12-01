import { NextResponse } from "next/server";

/**
 * Access boundary and rate limit for the API.
 * If REVENG_ACCESS_KEY is set, every API call must carry it (cookie set by /api/unlock, or the
 * x-access-key header). Writes are limited per client to 90 a minute, in memory per server process.
 */
const WINDOW = 60_000, LIMIT = 90;
const hits = new Map<string, number[]>();

export function rateLimited(key: string, now = Date.now(), limit = LIMIT): number {
  const list = (hits.get(key) ?? []).filter((t) => now - t < WINDOW);
  if (list.length >= limit) { hits.set(key, list); return Math.ceil((WINDOW - (now - list[0])) / 1000); }
  list.push(now); hits.set(key, list);
  if (hits.size > 5000) hits.clear();
  return 0;
}
export function resetRateLimit() { hits.clear(); }

export function authorised(req: Request, env: NodeJS.ProcessEnv = process.env): boolean {
  const key = env.REVENG_ACCESS_KEY;
  if (!key) return true;
  const cookie = req.headers.get("cookie")?.match(/(?:^|;\s*)reveng_key=([^;]+)/)?.[1];
  return req.headers.get("x-access-key") === key || (cookie ? decodeURIComponent(cookie) === key : false);
}

export function guard(req: Request, write: boolean): NextResponse | null {
  if (!authorised(req)) return NextResponse.json({ error: "This workspace is locked", locked: true }, { status: 401 });
  if (write) {
    const who = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
    const wait = rateLimited(who);
    if (wait) return NextResponse.json({ error: `Too many changes. Try again in ${wait} seconds.` }, { status: 429, headers: { "retry-after": String(wait) } });
  }
  return null;
}
