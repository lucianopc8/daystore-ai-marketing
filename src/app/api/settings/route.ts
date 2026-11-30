import { SettingsInput } from "@/lib/schemas";
import { getRepository } from "@/lib/db";
import { handle } from "@/lib/api";

export async function GET() {
  return handle("GET /settings", () => getRepository().getSettings());
}

export async function PUT(req: Request) {
  return handle("PUT /settings", async () => getRepository().saveSettings(SettingsInput.parse(await req.json())));
}
