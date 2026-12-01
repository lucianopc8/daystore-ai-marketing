import { z } from "zod";
import { handle } from "@/lib/api";
import { testProvider } from "@/lib/integrations/meta";

export async function POST(req: Request) {
  return handle("POST /integrations/test", async () => {
    const { provider } = z.object({ provider: z.enum(["instagram", "meta-ads", "whatsapp"]) }).parse(await req.json());
    return { message: await testProvider(provider) };
  });
}
