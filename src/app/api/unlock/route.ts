import { NextResponse } from "next/server";
import { rateLimited } from "@/lib/guard";

export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  const who = `unlock:${req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local"}`;
  const wait = rateLimited(who, Date.now(), 10);
  if (wait) return NextResponse.json({ error: `Too many attempts. Try again in ${wait} seconds.` }, { status: 429 });
  const { key } = (await req.json().catch(() => ({}))) as { key?: string };
  const expected = process.env.REVENG_ACCESS_KEY;
  if (!expected) return NextResponse.json({ ok: true });
  if (key !== expected) return NextResponse.json({ error: "That key is not right." }, { status: 401 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set("reveng_key", expected, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 12 });
  return res;
}
