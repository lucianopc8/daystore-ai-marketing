import { handle } from "@/lib/api";
import { PROVIDERS, type Provider } from "@/lib/integrations/meta";

/** Situação de cada integração (nunca devolve os tokens). */
export async function GET() {
  return handle("GET /integrations", async () =>
    (Object.keys(PROVIDERS) as Provider[]).map((id) => ({ id, label: PROVIDERS[id].label, configured: PROVIDERS[id].configured(), vars: PROVIDERS[id].vars })),
  );
}
