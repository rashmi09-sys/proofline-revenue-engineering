import type { Db } from "../types";
import type { Backend } from "./index";

/**
 * One row in `reveng_state` holds the whole document (see supabase/schema.sql).
 * Talks to PostgREST directly so there is no client dependency.
 * Covered by unit tests with a mocked fetch; not run against a live project in this build.
 */
export function supabaseBackend(url: string, key: string, fetchImpl: typeof fetch = fetch): Backend {
  const base = `${url.replace(/\/$/, "")}/rest/v1/reveng_state`;
  const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
  return {
    name: "supabase",
    durable: true,
    async read() {
      const res = await fetchImpl(`${base}?id=eq.main&select=doc`, { headers, cache: "no-store" });
      if (!res.ok) throw new Error(`Supabase read failed: ${res.status}`);
      const rows = (await res.json()) as { doc: Db }[];
      return rows[0]?.doc ?? null;
    },
    async write(db) {
      const res = await fetchImpl(base, {
        method: "POST",
        headers: { ...headers, Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ id: "main", doc: db, updated_at: new Date().toISOString() }),
      });
      if (!res.ok) throw new Error(`Supabase write failed: ${res.status}`);
    },
  };
}
