import { z } from "zod";
import { getRepository } from "@/lib/db";
import { handle } from "@/lib/api";
import { demoData } from "@/lib/demo";
import { todayISO } from "@/lib/metrics";

const Body = z.object({ action: z.enum(["load", "clear"]) });

export async function POST(req: Request) {
  return handle("POST /demo", async () => {
    const { action } = Body.parse(await req.json());
    const repo = getRepository();
    if (action === "clear") return { removed: await repo.clearSimulated() };
    await repo.clearSimulated();
    const d = demoData(todayISO());
    await repo.createMany("products", d.products);
    await repo.createMany("metrics", d.metrics);
    await repo.createMany("contacts", d.contacts);
    await repo.createMany("campaigns", d.campaigns);
    return { loaded: d.products.length + d.metrics.length + d.contacts.length + d.campaigns.length };
  });
}
