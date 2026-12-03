import type { Db } from "../types";
import type { Backend } from "./index";

/**
 * One row per visitor in `reveng_state` (see supabase/schema.sql). The table has row level
 * security on and no policies, so only this server, holding the service role key, can read it.
 * Every request is filtered to the caller's own row id.
 * Talks to PostgREST directly so there is no client dependency.
 */
export function supabaseBackend(url: string, key: string, visitor: string, fetchImpl: typeof fetch = fetch): Backend {
  const base = `${url.replace(/\/$/, "")}/rest/v1/reveng_state`;
  const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  const id = `v_${visitor}`;
  return {
    name: "supabase",
    durable: true,
    async read() {
      const res = await fetchImpl(`${base}?id=eq.${id}&select=doc`, { headers, cache: "no-store" });
      if (!res.ok) throw new Error(`Storage read failed (${res.status})`);
      const rows = (await res.json()) as { doc: Db }[];
      return rows[0]?.doc ?? null;
    },
    async write(db) {
      const res = await fetchImpl(base, {
        method: "POST",
        headers: { ...headers, Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ id, doc: db, updated_at: new Date().toISOString() }),
      });
      if (!res.ok) throw new Error(`Storage write failed (${res.status})`);
    },
  };
}
