"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { CollectionName, CollectionRecord, SettingsInput } from "@/lib/schemas";
import type { AiRequest, AiResponse } from "@/lib/ai/schemas";

export class ApiError extends Error {
  constructor(message: string, public issues?: { path: string; message: string }[]) {
    super(message);
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  } catch {
    throw new ApiError("Sem conexão com o servidor. Verifique sua internet.");
  }
  const json = await res.json().catch(() => ({}));
  if (res.status === 401 && typeof window !== "undefined") window.location.href = "/login";
  if (!res.ok) {
    const issues = json.issues as { path: string; message: string }[] | undefined;
    const detail = issues?.length ? `: ${issues.map((i) => `${i.path || "campo"} (${i.message})`).join(", ")}` : "";
    throw new ApiError((json.error ?? "Erro inesperado") + detail, issues);
  }
  return json.data as T;
}

/* ---------- Evento global para manter as telas sincronizadas ---------- */
const listeners = new Map<string, Set<() => void>>();
export function notifyChange(col: string) {
  listeners.get(col)?.forEach((fn) => fn());
}

export function useCollection<C extends CollectionName>(col: C) {
  type R = CollectionRecord[C];
  const [items, setItems] = useState<R[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  const reload = useCallback(async () => {
    try {
      const data = await api<R[]>(`/api/data/${col}`);
      if (mounted.current) {
        setItems(data);
        setError(null);
      }
    } catch (e) {
      if (mounted.current) setError((e as Error).message);
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [col]);

  useEffect(() => {
    mounted.current = true;
    reload();
    const set = listeners.get(col) ?? new Set();
    set.add(reload);
    listeners.set(col, set);
    return () => {
      mounted.current = false;
      set.delete(reload);
    };
  }, [col, reload]);

  const create = useCallback(
    async (data: Partial<R> | Partial<R>[]) => {
      const res = await api<R | R[]>(`/api/data/${col}`, { method: "POST", body: JSON.stringify(data) });
      notifyChange(col);
      return res;
    },
    [col],
  );
  const update = useCallback(
    async (id: string, data: Partial<R>) => {
      setItems((prev) => prev.map((x) => (x.id === id ? { ...x, ...data } : x))); // otimista
      try {
        const res = await api<R>(`/api/data/${col}/${id}`, { method: "PATCH", body: JSON.stringify(data) });
        notifyChange(col);
        return res;
      } catch (e) {
        reload();
        throw e;
      }
    },
    [col, reload],
  );
  const remove = useCallback(
    async (id: string) => {
      setItems((prev) => prev.filter((x) => x.id !== id));
      try {
        await api(`/api/data/${col}/${id}`, { method: "DELETE" });
        notifyChange(col);
      } catch (e) {
        reload();
        throw e;
      }
    },
    [col, reload],
  );
  return { items, loading, error, reload, create, update, remove };
}

export function useSettings() {
  const [settings, setSettings] = useState<SettingsInput | null>(null);
  useEffect(() => {
    api<SettingsInput>("/api/settings").then(setSettings).catch(() => setSettings(null));
  }, []);
  const save = async (s: SettingsInput) => {
    const r = await api<SettingsInput>("/api/settings", { method: "PUT", body: JSON.stringify(s) });
    setSettings(r);
    return r;
  };
  return { settings, save };
}

export function useAi<T>() {
  const [result, setResult] = useState<AiResponse<T> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async (req: AiRequest) => {
    setLoading(true);
    setError(null);
    try {
      const r = await api<AiResponse<T>>("/api/ai", { method: "POST", body: JSON.stringify(req) });
      setResult(r);
      return r;
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);
  return { result, loading, error, run, setResult };
}

export type Status = { ai: { connected: boolean; model?: string }; database: "local" | "supabase"; auth: boolean; meta: boolean; instagram: boolean; whatsappApi: boolean };
let statusCache: Promise<Status> | null = null;
export function useStatus() {
  const [status, setStatus] = useState<Status | null>(null);
  useEffect(() => {
    statusCache ??= api<Status>("/api/status");
    statusCache.then(setStatus).catch(() => (statusCache = null));
  }, []);
  return status;
}
