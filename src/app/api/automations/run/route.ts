import { handle } from "@/lib/api";
import { getRepository } from "@/lib/db";
import { loadContext } from "@/lib/ai";
import { planAutomations, type Intent } from "@/lib/automations";
import { AutomationRunInput, CalendarItemInput, CampaignInput, SavedContentInput, TaskInput } from "@/lib/schemas";
import { logger } from "@/lib/logger";

/** Executa as automações ligadas para o usuário logado. Idempotente: cada ação tem uma chave e roda uma vez só. */
export async function POST() {
  return handle("POST /automations/run", async () => {
    const repo = getRepository();
    const [ctx, settings, runs] = await Promise.all([loadContext(), repo.getSettings(), repo.list("automation_runs")]);
    const intents = planAutomations(ctx, settings.automations, new Set(runs.map((r) => r.key)));
    const done: { automationId: string; summary: string }[] = [];
    const failed: { automationId: string; error: string }[] = [];
    for (const i of intents) {
      try {
        const ref = await execute(repo, i);
        await repo.create("automation_runs", AutomationRunInput.parse({ automationId: i.automationId, key: i.key, date: ctx.today, summary: i.summary, ...ref }));
        done.push({ automationId: i.automationId, summary: i.summary });
      } catch (error) {
        logger.error("automation.failed", { automation: i.automationId, error });
        failed.push({ automationId: i.automationId, error: (error as Error).message });
      }
    }
    return { ran: done.length, done, failed };
  });
}

async function execute(repo: ReturnType<typeof getRepository>, i: Intent): Promise<{ refType: "task" | "campaign" | "calendar" | "report"; refId: string | null }> {
  switch (i.kind) {
    case "task": {
      const t = await repo.create("tasks", TaskInput.parse(i.task));
      return { refType: "task", refId: t.id };
    }
    case "campaign": {
      const c = await repo.create("campaigns", CampaignInput.parse(i.campaign));
      if (i.calendar.length) await repo.createMany("calendar", i.calendar.map((x) => CalendarItemInput.parse({ ...x, campaignId: c.id, productId: i.productId })));
      return { refType: "campaign", refId: c.id };
    }
    case "calendar": {
      await repo.createMany("calendar", i.items.map((x) => CalendarItemInput.parse(x)));
      return { refType: "calendar", refId: null };
    }
    case "report": {
      const r = await repo.create("saved_contents", SavedContentInput.parse(i.report));
      return { refType: "report", refId: r.id };
    }
  }
}
