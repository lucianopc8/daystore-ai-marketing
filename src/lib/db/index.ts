import "server-only";
import { features } from "@/lib/env";
import { localRepository } from "./local";
import { supabaseRepository } from "./supabase";
import type { Repository } from "./types";

export class StorageNotConfiguredError extends Error {
  constructor() {
    super("Banco de dados não configurado: em hospedagem na nuvem (Vercel), defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  }
}

export function getRepository(): Repository {
  if (features.supabase) return supabaseRepository;
  // Em ambientes serverless o disco é somente leitura: o modo local não funciona.
  if (process.env.VERCEL) throw new StorageNotConfiguredError();
  return localRepository;
}
export { NotAuthenticatedError } from "./types";
