"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { Db } from "@/lib/types";
import { applyMutation, type Mutation } from "@/lib/reducer";

interface Env { storage: string; demoModeDefault: boolean; githubToken: boolean; llm: boolean; proofline: boolean }
interface Toast { id: number; kind: "success" | "error"; text: string }
interface Ctx {
  db: Db | null;
  env: Env | null;
  status: "loading" | "ready" | "error";
  error: string | null;
  demoMode: boolean;
  setDemoMode(v: boolean): void;
  mutate(m: Mutation, success?: string): Promise<boolean>;
  reset(): Promise<void>;
  reload(): void;
  notify(kind: Toast["kind"], text: string): void;
  toasts: Toast[];
}
const C = createContext<Ctx | null>(null);

export function DbProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<Db | null>(null);
  const [env, setEnv] = useState<Env | null>(null);
  const [status, setStatus] = useState<Ctx["status"]>("loading");
  const [error, setError] = useState<string | null>(null);
  const [demoMode, setDemo] = useState(true);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dbRef = useRef<Db | null>(null);
  dbRef.current = db;

  const notify = useCallback((kind: Toast["kind"], text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 6000 : 2600);
  }, []);

  const load = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Server answered ${res.status}`);
      setDb(data.db);
      setEnv(data.env);
      const stored = typeof window !== "undefined" ? window.localStorage.getItem("revos.demoMode") : null;
      setDemo(stored === null ? data.env.demoModeDefault : stored === "on");
      setStatus("ready");
    } catch (e) {
      setError((e as Error).message);
      setStatus("error");
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const mutate = useCallback(async (m: Mutation, success?: string) => {
    const before = dbRef.current;
    if (!before) return false;
    try {
      setDb(applyMutation(before, m));
    } catch (e) {
      notify("error", (e as Error).message);
      return false;
    }
    try {
      const res = await fetch("/api/mutate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(m) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Server answered ${res.status}`);
      setDb(data.db);
      if (success) notify("success", success);
      return true;
    } catch (e) {
      setDb(before);
      notify("error", `Not saved: ${(e as Error).message}`);
      return false;
    }
  }, [notify]);

  const reset = useCallback(async () => {
    try {
      const res = await fetch("/api/reset", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setDb(data.db);
      notify("success", "Workspace reset to seed data");
    } catch (e) {
      notify("error", `Reset failed: ${(e as Error).message}`);
    }
  }, [notify]);

  const setDemoMode = useCallback((v: boolean) => {
    setDemo(v);
    try { window.localStorage.setItem("revos.demoMode", v ? "on" : "off"); } catch { /* storage unavailable */ }
  }, []);

  return (
    <C.Provider value={{ db, env, status, error, demoMode, setDemoMode, mutate, reset, reload: load, notify, toasts }}>{children}</C.Provider>
  );
}

export function useDb(): Ctx {
  const c = useContext(C);
  if (!c) throw new Error("useDb outside provider");
  return c;
}
