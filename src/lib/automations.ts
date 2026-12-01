/**
 * AUTOMAÇÕES DE MARKETING
 * Cada automação olha os dados da loja e, quando a condição acontece, cria algo concreto
 * (tarefa, rascunho de campanha, itens no calendário ou relatório). Nada é publicado nem enviado
 * sozinho: tudo nasce como tarefa ou rascunho para a equipe aprovar.
 * Cada ação tem uma chave única para não se repetir (ex.: "parado:<produto>:2026-12").
 */
import { addDays, diffDays, formatDateBR, parseISO } from "@/lib/metrics";
import type { CampaignType, AutomationRun } from "@/lib/schemas";
import { channelToKind, resolvePlanDate } from "@/lib/campaigns";
import { suggestedStage } from "@/lib/crm";
import { canMessage } from "@/lib/whatsapp";
import type { BusinessContext } from "@/lib/ai/context";
import * as rules from "@/lib/ai/rules";

export type AutomationId =
  | "produto-novo" | "sexta-fim-de-semana" | "campanha-fraca" | "produto-parado"
  | "cliente-inativo" | "data-comemorativa" | "rotina-diaria" | "resumo-semanal";

export const AUTOMATIONS: { id: AutomationId; name: string; when: string; does: string; defaultOn: boolean }[] = [
  { id: "produto-novo", name: "Produto novo → campanha", when: "Quando um produto é cadastrado (entrada nos últimos 3 dias)", does: "Cria um rascunho de campanha de lançamento com as ações no calendário", defaultOn: true },
  { id: "sexta-fim-de-semana", name: "Sexta-feira → campanha de fim de semana", when: "Toda sexta-feira", does: "Cria um rascunho de promoção relâmpago para sábado e domingo", defaultOn: true },
  { id: "campanha-fraca", name: "Campanha fraca → alerta", when: "Quando uma campanha ativa está com baixo desempenho", does: "Cria uma tarefa urgente com o motivo e o que ajustar", defaultOn: true },
  { id: "produto-parado", name: "Produto parado → promoção", when: "Quando um produto está parado no estoque", does: "Cria uma tarefa para montar promoção ou kit (uma vez por mês por produto)", defaultOn: true },
  { id: "cliente-inativo", name: "Cliente inativa → recuperação", when: "Quando há clientes há mais de 90 dias sem comprar", does: "Cria uma tarefa de reconquista só com quem autorizou mensagens (uma vez por semana)", defaultOn: true },
  { id: "data-comemorativa", name: "Data comemorativa → plano", when: "Quando faltam até 21 dias para uma data comemorativa", does: "Cria um rascunho de campanha temática com as ações no calendário", defaultOn: true },
  { id: "rotina-diaria", name: "Rotina diária de conteúdo", when: "Todo dia, se o calendário de hoje estiver vazio", does: "Coloca no calendário o post e os Stories do dia (como ideia)", defaultOn: true },
  { id: "resumo-semanal", name: "Resumo semanal", when: "Uma vez por semana (a partir de segunda-feira)", does: "Gera e salva o relatório semanal em Relatórios", defaultOn: true },
];

export const isOn = (id: AutomationId, enabled: Record<string, boolean> | undefined) => enabled?.[id] ?? AUTOMATIONS.find((a) => a.id === id)!.defaultOn;

/** Semana ISO no formato 2026-W49. */
export function isoWeek(d: string) {
  const date = parseISO(d);
  const day = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - day + 3);
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round(((date.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

type TaskData = { title: string; type: string; priority: "alta" | "media" | "baixa"; date: string; status: "pendente" };
type CalendarData = { date: string; time: string; kind: string; title: string; description: string; status: "ideia" | "planejado"; origin: "regras"; productId?: string | null };
export type Intent = { automationId: AutomationId; key: string; summary: string } & (
  | { kind: "task"; task: TaskData }
  | { kind: "campaign"; campaign: Record<string, unknown>; calendar: Omit<CalendarData, "productId">[]; productId: string | null }
  | { kind: "calendar"; items: CalendarData[] }
  | { kind: "report"; report: { module: "relatorios"; kind: string; title: string; payload: unknown; engine: "regras" } }
);

const DATE_TO_TYPE: Record<string, CampaignType> = { Natal: "natal", "Dia das Mães": "dia-das-maes", "Dia dos Namorados": "dia-dos-namorados", "Black Friday": "black-friday" };

function campaignIntent(ctx: BusinessContext, id: AutomationId, key: string, type: CampaignType, start: string, end: string, productIds: string[], why: string): Intent {
  const res = rules.campaign(ctx, { action: "campaign", type, productIds, startDate: start, endDate: end, budget: 0 });
  const calendar = res.plan.calendar.map((c, i) => ({
    date: resolvePlanDate(c.day, i, res.plan.calendar.length, start, end),
    time: "",
    kind: channelToKind(c.channel),
    title: `${res.name}: ${c.action}`.slice(0, 160),
    description: `Canal: ${c.channel}`,
    status: "planejado" as const,
    origin: "regras" as const,
  }));
  return {
    automationId: id,
    key,
    kind: "campaign",
    summary: `Rascunho de campanha "${res.name}" criado (${why}).`,
    campaign: { name: res.name, type, status: "rascunho", startDate: start, endDate: end, productIds, budget: 0, plan: res.plan, planEngine: "regras", resultsSource: "manual", notes: `Criada pela automação: ${why}.` },
    calendar,
    productId: productIds[0] ?? null,
  };
}

/** Decide o que cada automação ligada deve fazer hoje. Função pura: não grava nada. */
export function planAutomations(ctx: BusinessContext, enabled: Record<string, boolean> | undefined, doneKeys: Set<string>): Intent[] {
  const t = ctx.today;
  const out: Intent[] = [];
  const add = (i: Intent) => { if (!doneKeys.has(i.key) && !out.some((x) => x.key === i.key)) out.push(i); };
  const task = (title: string, type: string, priority: TaskData["priority"]): TaskData => ({ title: title.slice(0, 160), type, priority, date: t, status: "pendente" });
  const month = t.slice(0, 7);
  const week = isoWeek(t);

  if (isOn("produto-novo", enabled)) {
    ctx.products.filter((p) => p.source !== "simulado" && p.stock > 0 && diffDays(t, p.entryDate) >= 0 && diffDays(t, p.entryDate) <= 3).slice(0, 3).forEach((p) =>
      add(campaignIntent(ctx, "produto-novo", `produto-novo:${p.id}`, "novidades", t, addDays(t, 6), [p.id], `produto novo: ${p.name}`)),
    );
  }
  if (isOn("sexta-fim-de-semana", enabled) && ctx.weekday === 5) {
    add(campaignIntent(ctx, "sexta-fim-de-semana", `sexta:${t}`, "relampago", addDays(t, 1), addDays(t, 2), [], "fim de semana"));
  }
  if (isOn("campanha-fraca", enabled)) {
    ctx.campaigns.filter((c) => c.status === "ativa" && c.resultsSource !== "simulado" && c.health.level === "atencao").forEach((c) =>
      add({ automationId: "campanha-fraca", key: `campanha-fraca:${c.id}:${week}`, kind: "task", summary: `Alerta: campanha "${c.name}" com baixo desempenho.`, task: task(`Revisar campanha "${c.name}": ${c.health.reason}`, "analisar-resultados", "alta") }),
    );
  }
  if (isOn("produto-parado", enabled)) {
    ctx.products.filter((p) => p.source !== "simulado" && p.tags.includes("parado")).slice(0, 5).forEach((p) =>
      add({ automationId: "produto-parado", key: `parado:${p.id}:${month}`, kind: "task", summary: `Sugestão de promoção para ${p.name} (parado há ${p.daysInStock} dias).`, task: task(`Criar promoção ou kit para ${p.name} (parado há ${p.daysInStock} dias)`, "divulgar-promocao", "media") }),
    );
  }
  if (isOn("cliente-inativo", enabled)) {
    const inactive = ctx.raw.contacts.filter((c) => canMessage(c) && suggestedStage(c, t) === "inativo");
    if (inactive.length) {
      const names = inactive.slice(0, 3).map((c) => c.name.split(" ")[0]).join(", ");
      add({ automationId: "cliente-inativo", key: `inativos:${week}`, kind: "task", summary: `${inactive.length} cliente(s) inativa(s) para reconquistar.`, task: task(`Reconquistar ${inactive.length} cliente(s) inativa(s) que autorizaram mensagens (${names}${inactive.length > 3 ? "..." : ""}) · ver Clientes / CRM`, "responder-clientes", "media") });
    }
  }
  if (isOn("data-comemorativa", enabled)) {
    ctx.upcoming.filter((d) => d.daysLeft <= 21).forEach((d) => {
      const type = DATE_TO_TYPE[d.name] ?? "novidades";
      const start = t;
      const end = d.date > t ? d.date : addDays(t, 1);
      add(campaignIntent(ctx, "data-comemorativa", `data:${d.name}:${d.date.slice(0, 4)}`, type, start, end, [], `${d.name} em ${d.daysLeft} dias (${formatDateBR(d.date)})`));
    });
  }
  if (isOn("rotina-diaria", enabled) && ctx.calendarToday.length === 0) {
    const plan = rules.calendarPlan(ctx, { action: "calendar", startDate: t, days: 1 });
    add({ automationId: "rotina-diaria", key: `rotina:${t}`, kind: "calendar", summary: `${plan.items.length} conteúdo(s) do dia colocados no calendário.`, items: plan.items.map((i) => ({ ...i, status: "ideia" as const, origin: "regras" as const })) });
  }
  if (isOn("resumo-semanal", enabled)) {
    const r = rules.smartReport(ctx, "semanal");
    add({ automationId: "resumo-semanal", key: `semanal:${week}`, kind: "report", summary: `Resumo semanal salvo (${r.title}).`, report: { module: "relatorios", kind: "semanal", title: r.title, payload: r, engine: "regras" } });
  }
  return out;
}

export const lastRunOf = (runs: AutomationRun[], id: AutomationId) => runs.filter((r) => r.automationId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
