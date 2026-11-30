import type { CollectionName, CollectionRecord, SettingsInput } from "@/lib/schemas";

export interface Repository {
  readonly kind: "local" | "supabase";
  list<C extends CollectionName>(col: C): Promise<CollectionRecord[C][]>;
  get<C extends CollectionName>(col: C, id: string): Promise<CollectionRecord[C] | null>;
  create<C extends CollectionName>(col: C, data: Record<string, unknown>): Promise<CollectionRecord[C]>;
  createMany<C extends CollectionName>(col: C, data: Record<string, unknown>[]): Promise<CollectionRecord[C][]>;
  update<C extends CollectionName>(col: C, id: string, data: Record<string, unknown>): Promise<CollectionRecord[C] | null>;
  remove(col: CollectionName, id: string): Promise<boolean>;
  /** Remove todos os registros com source = 'simulado' (produtos, métricas, contatos). */
  clearSimulated(): Promise<number>;
  getSettings(): Promise<SettingsInput>;
  saveSettings(data: SettingsInput): Promise<SettingsInput>;
}

export class NotAuthenticatedError extends Error {
  constructor() {
    super("Sessão expirada. Faça login novamente.");
  }
}
