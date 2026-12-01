import { features, env } from "@/lib/env";
import { handle } from "@/lib/api";

export async function GET() {
  return handle("GET /status", async () => ({
    ai: features.ai ? { connected: true, model: env.aiModel } : { connected: false },
    database: features.supabase ? "supabase" : "local",
    auth: features.supabase,
    meta: features.meta,
    instagram: features.instagram,
    whatsappApi: features.whatsappApi,
  }));
}
