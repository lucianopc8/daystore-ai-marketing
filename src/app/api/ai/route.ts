import { AiRequest } from "@/lib/ai/schemas";
import { runAi } from "@/lib/ai";
import { handle } from "@/lib/api";

export const maxDuration = 120;

export async function POST(req: Request) {
  return handle("POST /ai", async () => runAi(AiRequest.parse(await req.json())));
}
