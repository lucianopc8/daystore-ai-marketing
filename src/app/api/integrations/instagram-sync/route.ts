import { handle } from "@/lib/api";
import { getRepository } from "@/lib/db";
import { instagramToday } from "@/lib/integrations/meta";
import { MetricInput } from "@/lib/schemas";
import { todayISO } from "@/lib/metrics";

/** Grava os números reais do Instagram de hoje como métrica de origem "real" (atualiza se já existir). */
export async function POST() {
  return handle("POST /integrations/instagram-sync", async () => {
    const repo = getRepository();
    const ig = await instagramToday();
    const today = todayISO();
    const existing = (await repo.list("metrics")).find((m) => m.date === today && m.source === "real");
    const data: Record<string, unknown> = { igFollowers: ig.followers };
    if (ig.reach !== null) data.reach = ig.reach;
    if (ig.views !== null) data.igViews = ig.views;
    if (existing) await repo.update("metrics", existing.id, data);
    else await repo.create("metrics", MetricInput.parse({ date: today, source: "real", ...data, notes: "Sincronizado do Instagram" }));
    return { ...ig, date: today };
  });
}
