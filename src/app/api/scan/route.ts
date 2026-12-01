import { NextResponse } from "next/server";
import { loadDb, mutateDb } from "@/lib/store";
import { guard } from "@/lib/guard";
import { ScanError, missionFromScan, missionIdFor, parseRepo, scanRepo } from "@/lib/scan";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Reads one public GitHub repository and adds a mission built from it to the live workspace.
 * Read-only against GitHub. A repository that already has a mission is returned, not rescanned.
 */
export async function POST(req: Request) {
  const blocked = guard(req, true);
  if (blocked) return blocked;
  const body = (await req.json().catch(() => ({}))) as { repo?: string };
  try {
    const repo = parseRepo(String(body.repo ?? ""));
    const db0 = await loadDb();
    const existing = db0.live.missions.find((m) => m.repo.toLowerCase() === repo.toLowerCase() || m.id === missionIdFor(repo));
    if (existing) return NextResponse.json({ id: existing.id, db: db0, existing: true });
    const mission = missionFromScan(await scanRepo(repo, fetch, process.env.GITHUB_TOKEN ?? ""));
    const db = await mutateDb({ type: "add", env: "live", collection: "missions", item: mission as unknown as Record<string, unknown> });
    return NextResponse.json({ id: mission.id, db, existing: false });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: e instanceof ScanError ? e.status : 500 });
  }
}
