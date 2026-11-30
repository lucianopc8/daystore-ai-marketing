import "server-only";
import { features } from "@/lib/env";
import { localRepository } from "./local";
import { supabaseRepository } from "./supabase";
import type { Repository } from "./types";

export function getRepository(): Repository {
  return features.supabase ? supabaseRepository : localRepository;
}
export { NotAuthenticatedError } from "./types";
