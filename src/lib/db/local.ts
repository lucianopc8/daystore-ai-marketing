import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { collectionNames, SettingsInput, type CollectionName, type CollectionRecord } from "@/lib/schemas";
import type { Repository } from "./types";

type DB = { settings: SettingsInput | null } & { [K in CollectionName]: CollectionRecord[K][] };

const DATA_DIR = process.env.LOCAL_DATA_DIR || path.join(process.cwd(), ".data");
const FILE = path.join(DATA_DIR, "db.json");

function emptyDb(): DB {
  const db = { settings: null } as DB;
  for (const c of collectionNames) (db as Record<string, unknown>)[c] = [];
  return db;
}

let cache: DB | null = null;
let queue: Promise<unknown> = Promise.resolve();

async function load(): Promise<DB> {
  if (cache) return cache;
  try {
    const raw = await fs.readFile(FILE, "utf8");
    cache = { ...emptyDb(), ...(JSON.parse(raw) as Partial<DB>) } as DB;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    cache = emptyDb();
  }
  return cache;
}

async function persist(db: DB) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
  await fs.rename(tmp, FILE);
}

/** Serializa as escritas para evitar corrida entre requisições simultâneas. */
function mutate<T>(fn: (db: DB) => T | Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const db = await load();
    const result = await fn(db);
    await persist(db);
    return result;
  });
  queue = run.catch(() => undefined);
  return run;
}

export const localRepository: Repository = {
  kind: "local",
  async list(col) {
    const db = await load();
    return [...db[col]] as never;
  },
  async get(col, id) {
    const db = await load();
    return ((db[col] as { id: string }[]).find((r) => r.id === id) ?? null) as never;
  },
  async create(col, data) {
    return mutate((db) => {
      const now = new Date().toISOString();
      const rec = { ...data, id: randomUUID(), createdAt: now, updatedAt: now };
      (db[col] as unknown[]).push(rec);
      return rec as never;
    });
  },
  async createMany(col, rows) {
    return mutate((db) => {
      const now = new Date().toISOString();
      const recs = rows.map((d) => ({ ...d, id: randomUUID(), createdAt: now, updatedAt: now }));
      (db[col] as unknown[]).push(...recs);
      return recs as never;
    });
  },
  async update(col, id, data) {
    return mutate((db) => {
      const list = db[col] as Record<string, unknown>[];
      const i = list.findIndex((r) => r.id === id);
      if (i < 0) return null as never;
      list[i] = { ...list[i], ...data, id, updatedAt: new Date().toISOString() };
      return list[i] as never;
    });
  },
  async remove(col, id) {
    return mutate((db) => {
      const list = db[col] as { id: string }[];
      const before = list.length;
      (db as Record<string, unknown>)[col] = list.filter((r) => r.id !== id);
      return before !== (db[col] as unknown[]).length;
    });
  },
  async clearSimulated() {
    return mutate((db) => {
      let removed = 0;
      for (const c of ["products", "metrics", "contacts"] as const) {
        const list = db[c] as { source?: string }[];
        const kept = list.filter((r) => r.source !== "simulado");
        removed += list.length - kept.length;
        (db as Record<string, unknown>)[c] = kept;
      }
      const camps = db.campaigns.filter((c) => c.resultsSource !== "simulado");
      removed += db.campaigns.length - camps.length;
      db.campaigns = camps;
      return removed;
    });
  },
  async getSettings() {
    const db = await load();
    return SettingsInput.parse(db.settings ?? {});
  },
  async saveSettings(data) {
    return mutate((db) => {
      db.settings = data;
      return data;
    });
  },
};
