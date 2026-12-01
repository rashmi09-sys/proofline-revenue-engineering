import { NextResponse } from "next/server";
import { GitHubError, inspectRepo } from "@/lib/github";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { repo?: string; demoMode?: boolean };
  if (!body.repo) return NextResponse.json({ error: "Enter a repository" }, { status: 400 });
  try {
    const result = await inspectRepo(body.repo, { demoMode: body.demoMode !== false, token: process.env.GITHUB_TOKEN });
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof GitHubError) {
      const status = e.kind === "rate_limit" ? 429 : e.kind === "not_found" ? 404 : e.kind === "network" ? 502 : 400;
      return NextResponse.json({ error: e.message, kind: e.kind, resetAt: e.resetAt }, { status });
    }
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
