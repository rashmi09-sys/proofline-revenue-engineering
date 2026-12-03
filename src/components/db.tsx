"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { Db, EnvId, Workspace } from "@/lib/types";
import { applyMutation, type Mutation } from "@/lib/reducer";

type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never;
export type Op = DistributiveOmit<Mutation, "env">;
interface Env { storage: string; durable: boolean; proofline: boolean; locked: boolean; github: boolean }
interface Toast { id: number; kind: "ok" | "error"; text: string }
interface Ctx {
  db: Db | null; ws: Workspace | null; envInfo: Env | null; env: EnvId; setEnv(e: EnvId): void;
  status: "loading" | "ready" | "error" | "locked"; error: string | null;
  mutate(op: Op, ok?: string): Promise<boolean>; adopt(db: Db): void; reset(scope?: "all" | "demo"): Promise<void>; reload(): void; unlock(key: string): Promise<string | null>;
  notify(kind: Toast["kind"], text: string): void; toasts: Toast[];
}
const C = createContext<Ctx | null>(null);

export function DbProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<Db | null>(null);
  const [envInfo, setEnvInfo] = useState<Env | null>(null);
  const [env, setEnvState] = useState<EnvId>("live");
  const [status, setStatus] = useState<Ctx["status"]>("loading");
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const ref = useRef<Db | null>(null);
  ref.current = db;
  const seq = useRef(0);

  const notify = useCallback((kind: Toast["kind"], text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 6000 : 2400);
  }, []);

  const load = useCallback(async () => {
    setStatus("loading"); setError(null);
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      const data = await res.json();
      if (res.status === 401 && data.locked) { setStatus("locked"); return; }
      if (!res.ok) throw new Error(data.error ?? `Server answered ${res.status}`);
      setDb(data.db); setEnvInfo(data.env);
      try { const e = window.localStorage.getItem("reveng.env"); if (e === "demo" || e === "live") setEnvState(e); } catch { /* storage unavailable */ }
      setStatus("ready");
    } catch (e) { setError((e as Error).message); setStatus("error"); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const setEnv = useCallback((e: EnvId) => { setEnvState(e); try { window.localStorage.setItem("reveng.env", e); } catch { /* storage unavailable */ } }, []);

  const mutate = useCallback(async (op: Op, ok?: string) => {
    const before = ref.current;
    if (!before) return false;
    const m = { ...op, env } as Mutation;
    const mine = ++seq.current;
    try { const next = applyMutation(before, m); ref.current = next; setDb(next); } catch (e) { notify("error", (e as Error).message); return false; }
    try {
      const res = await fetch("/api/mutate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(m) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Server answered ${res.status}`);
      if (mine === seq.current) setDb(data.db); // a later change is still in flight: keep the newer local state
      if (ok) notify("ok", ok); return true;
    } catch (e) { if (mine === seq.current) setDb(before); else void load(); notify("error", `Not saved: ${(e as Error).message}`); return false; }
  }, [env, notify, load]);

  const reset = useCallback(async (scope: "all" | "demo" = "all") => {
    try {
      const res = await fetch("/api/reset", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ scope }) }); const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setDb(data.db); notify("ok", scope === "demo" ? "Demo workspace reset to its starting state" : "Your workspace is reset to its starting state");
    } catch (e) { notify("error", `Reset failed: ${(e as Error).message}`); }
  }, [notify]);

  const unlock = useCallback(async (key: string) => {
    const res = await fetch("/api/unlock", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key }) });
    if (!res.ok) return ((await res.json()) as { error?: string }).error ?? "Could not unlock";
    await load(); return null;
  }, [load]);

  return <C.Provider value={{ db, ws: db ? db[env] : null, envInfo, env, setEnv, status, error, mutate, adopt: setDb, reset, reload: load, unlock, notify, toasts }}>{children}</C.Provider>;
}
export function useDb(): Ctx { const c = useContext(C); if (!c) throw new Error("useDb outside provider"); return c; }
