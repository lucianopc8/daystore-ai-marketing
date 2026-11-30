import "server-only";
import { SettingsInput, type CollectionName } from "@/lib/schemas";
import { createSupabaseServer } from "@/lib/supabase/server";
import { NotAuthenticatedError, type Repository } from "./types";

const toSnake = (s: string) => s.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
const toCamel = (s: string) => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

function rowToRecord(row: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (k === "owner_id") continue;
    out[toCamel(k)] = v;
  }
  return out;
}
function recordToRow(rec: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (k === "id" || k === "createdAt" || k === "updatedAt") continue;
    out[toSnake(k)] = v;
  }
  return out;
}

async function ctx() {
  const sb = await createSupabaseServer();
  const { data, error } = await sb.auth.getUser();
  if (error || !data.user) throw new NotAuthenticatedError();
  return { sb, userId: data.user.id };
}

function fail(op: string, col: string, error: { message: string } | null): never {
  throw new Error(`Supabase ${op} em ${col}: ${error?.message ?? "erro desconhecido"}`);
}

/**
 * Adaptador Supabase. As tabelas e políticas RLS estão em supabase/migrations/0001_init.sql.
 * Cada linha pertence ao usuário autenticado (owner_id = auth.uid()).
 */
export const supabaseRepository: Repository = {
  kind: "supabase",
  async list(col) {
    const { sb } = await ctx();
    const { data, error } = await sb.from(col).select("*").order("created_at", { ascending: true });
    if (error) fail("list", col, error);
    return (data ?? []).map(rowToRecord) as never;
  },
  async get(col, id) {
    const { sb } = await ctx();
    const { data, error } = await sb.from(col).select("*").eq("id", id).maybeSingle();
    if (error) fail("get", col, error);
    return (data ? rowToRecord(data) : null) as never;
  },
  async create(col, rec) {
    const { sb, userId } = await ctx();
    const { data, error } = await sb.from(col).insert({ ...recordToRow(rec), owner_id: userId }).select("*").single();
    if (error) fail("create", col, error);
    return rowToRecord(data) as never;
  },
  async createMany(col, rows) {
    if (!rows.length) return [] as never;
    const { sb, userId } = await ctx();
    const { data, error } = await sb
      .from(col)
      .insert(rows.map((r) => ({ ...recordToRow(r), owner_id: userId })))
      .select("*");
    if (error) fail("createMany", col, error);
    return (data ?? []).map(rowToRecord) as never;
  },
  async update(col, id, rec) {
    const { sb } = await ctx();
    const { data, error } = await sb
      .from(col)
      .update({ ...recordToRow(rec), updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) fail("update", col, error);
    return (data ? rowToRecord(data) : null) as never;
  },
  async remove(col: CollectionName, id) {
    const { sb } = await ctx();
    const { error, count } = await sb.from(col).delete({ count: "exact" }).eq("id", id);
    if (error) fail("delete", col, error);
    return (count ?? 0) > 0;
  },
  async clearSimulated() {
    const { sb } = await ctx();
    let total = 0;
    for (const col of ["products", "metrics", "contacts"] as const) {
      const { error, count } = await sb.from(col).delete({ count: "exact" }).eq("source", "simulado");
      if (error) fail("clearSimulated", col, error);
      total += count ?? 0;
    }
    const { error, count } = await sb.from("campaigns").delete({ count: "exact" }).eq("results_source", "simulado");
    if (error) fail("clearSimulated", "campaigns", error);
    return total + (count ?? 0);
  },
  async getSettings() {
    const { sb } = await ctx();
    const { data, error } = await sb.from("store_settings").select("data").maybeSingle();
    if (error) fail("get", "store_settings", error);
    return SettingsInput.parse(data?.data ?? {});
  },
  async saveSettings(settings) {
    const { sb, userId } = await ctx();
    const { error } = await sb
      .from("store_settings")
      .upsert({ owner_id: userId, data: settings, updated_at: new Date().toISOString() });
    if (error) fail("save", "store_settings", error);
    return settings;
  },
};
