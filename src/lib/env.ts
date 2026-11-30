import "server-only";

/** Leitura centralizada das variáveis de ambiente. Nunca importe este arquivo em componentes de cliente. */
export const env = {
  anthropicKey: process.env.ANTHROPIC_API_KEY?.trim() || "",
  aiModel: process.env.AI_MODEL?.trim() || "claude-opus-5-5",
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "",
  metaToken: process.env.META_ACCESS_TOKEN?.trim() || "",
  whatsappToken: process.env.WHATSAPP_TOKEN?.trim() || "",
};

export const features = {
  ai: Boolean(env.anthropicKey),
  supabase: Boolean(env.supabaseUrl && env.supabaseAnonKey),
  meta: Boolean(env.metaToken),
  whatsappApi: Boolean(env.whatsappToken),
};
