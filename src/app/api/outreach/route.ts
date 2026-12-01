import { NextResponse } from "next/server";
import { compose } from "@/lib/outreach";
import { rewriteWithLlm } from "@/lib/llm";
import { prospectById } from "@/lib/prospects";
import { OUTREACH_KINDS, type OutreachKind } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Generates a draft. There is no send endpoint in this application. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { accountId?: string; kind?: OutreachKind; role?: string; useLlm?: boolean };
  const p = body.accountId ? prospectById(body.accountId) : undefined;
  if (!p) return NextResponse.json({ error: "Outreach is generated only for accounts in the verified dataset" }, { status: 404 });
  if (!body.kind || !OUTREACH_KINDS.includes(body.kind)) return NextResponse.json({ error: "Unknown message type" }, { status: 400 });
  const draft = compose(p, body.kind, body.role ?? "");
  if (body.useLlm) {
    try {
      const out = await rewriteWithLlm(draft, draft.evidence);
      if (out) return NextResponse.json({ ...draft, ...out, generator: "llm" });
    } catch (e) {
      return NextResponse.json({ ...draft, generator: "template", notice: `${(e as Error).message}. Showing the template draft.` });
    }
  }
  return NextResponse.json({ ...draft, generator: "template" });
}
