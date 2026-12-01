import { handle } from "@/lib/api";
import { metaAdsLast7d } from "@/lib/integrations/meta";

export async function GET() {
  return handle("GET /integrations/meta-ads", () => metaAdsLast7d());
}
