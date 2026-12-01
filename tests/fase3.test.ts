import { describe, expect, it } from "vitest";
import { buildContext } from "@/lib/ai/context";
import * as rules from "@/lib/ai/rules";
import { demoData } from "@/lib/demo";
import { AdPlanResult, AiRequest } from "@/lib/ai/schemas";
import { AUTOMATIONS, isoWeek, planAutomations } from "@/lib/automations";
import { adDecision, adMetrics } from "@/lib/ads";
import { contentPerformance, funnel, monthProjection, productAbc, rfmGroup, weekdayPerformance } from "@/lib/analytics";
import { recommendStrategies, STRATEGIES } from "@/lib/strategies";
import { CalendarItemInput, ContactInput, MetricInput, ProductInput, SettingsInput, type Contact, type Metric, type Product } from "@/lib/schemas";

const withMeta = <T,>(xs: T[]) => xs.map((x, i) => ({ ...x, id: `id${i}`, createdAt: "", updatedAt: "" }));
function ctx(today: string, empty: boolean, extra: { products?: Product[] } = {}) {
  const d = demoData(today);
  return buildContext({
    today,
    settings: SettingsInput.parse({ city: "Campinas" }),
    products: [...(empty ? [] : withMeta(d.products)), ...(extra.products ?? [])],
    campaigns: empty ? [] : withMeta(d.campaigns),
    calendar: [],
    metrics: empty ? [] : withMeta(d.metrics),
    contacts: empty ? [] : withMeta(d.contacts),
    tasks: [],
  });
}

describe("Fase 3 · plano de anúncio (motor de regras)", () => {
  it.each([["sem dados", true], ["com dados", false]])("%s segue o esquema e não promete resultado", (_n, empty) => {
    const c = ctx("2026-11-30", empty as boolean);
    const req = AiRequest.parse({ action: "ad-plan", objective: "alcance-local", placements: ["stories", "reels"] });
    if (req.action !== "ad-plan") throw new Error();
    const r = AdPlanResult.parse(rules.adPlan(c, req));
    expect(r.plan.dailyBudget).toBeGreaterThan(0);
    expect(r.plan.region).toMatch(/Campinas/);
    expect(JSON.stringify(r)).not.toMatch(/garant/i);
  });
  it("valida orçamento e posicionamentos", () => {
    expect(AiRequest.safeParse({ action: "ad-plan", objective: "vendas", placements: [] }).success).toBe(false);
    expect(AiRequest.safeParse({ action: "ad-plan", objective: "xyz", placements: ["stories"] }).success).toBe(false);
  });
});

describe("Fase 3 · métricas e decisão de anúncio", () => {
  it("calcula CTR, CPC, custo por conversa e ROAS sem dividir por zero", () => {
    expect(adMetrics({ spend: 100, impressions: 10000, clicks: 200, conversations: 20, revenue: 400 })).toEqual({ ctr: 0.02, cpc: 0.5, costPerConversation: 5, roas: 4 });
    expect(adMetrics({ spend: 0, impressions: 0, clicks: 0, conversations: 0, revenue: 0 })).toEqual({ ctr: null, cpc: null, costPerConversation: null, roas: null });
  });
  it("não decide com poucos dias de dados", () => {
    expect(adDecision({ spend: 10, revenue: 0, conversations: 0, days: 1 }).decision).toBe("continuar");
  });
});

describe("Fase 3 · automações", () => {
  it("isoWeek segue a ISO 8601", () => {
    expect(isoWeek("2026-01-01")).toBe("2026-W01");
    expect(isoWeek("2026-12-31")).toBe("2026-W53");
    expect(isoWeek("2027-01-01")).toBe("2026-W53");
  });
  it("todas desligadas não fazem nada", () => {
    const off = Object.fromEntries(AUTOMATIONS.map((a) => [a.id, false]));
    expect(planAutomations(ctx("2026-12-04", false), off, new Set())).toEqual([]);
  });
  it("sexta-feira gera rascunho de campanha do fim de semana uma vez só", () => {
    const c = ctx("2026-12-04", true);
    const first = planAutomations(c, {}, new Set());
    const sexta = first.find((i) => i.automationId === "sexta-fim-de-semana");
    expect(sexta?.kind).toBe("campaign");
    if (sexta?.kind === "campaign") {
      expect(sexta.campaign.status).toBe("rascunho");
      sexta.calendar.forEach((x) => expect(CalendarItemInput.safeParse({ ...x, campaignId: "c" }).success).toBe(true));
    }
    const again = planAutomations(c, {}, new Set(first.map((i) => i.key)));
    expect(again).toEqual([]);
  });
  it("produto novo real gera campanha; produto simulado não", () => {
    const real = { ...ProductInput.parse({ name: "Colar Novo", category: "Colares", price: 89, stock: 5, entryDate: "2026-11-29" }), id: "pnew", createdAt: "", updatedAt: "" };
    const sim = { ...real, id: "psim", source: "simulado" as const };
    const keys = planAutomations(ctx("2026-12-01", true, { products: [real, sim] }), {}, new Set()).map((i) => i.key);
    expect(keys).toContain("produto-novo:pnew");
    expect(keys).not.toContain("produto-novo:psim");
  });
  it("não faz disparos: só cria tarefas, rascunhos, calendário e relatórios", () => {
    const intents = planAutomations(ctx("2026-12-04", false), {}, new Set());
    expect(intents.length).toBeGreaterThan(0);
    intents.forEach((i) => expect(["task", "campaign", "calendar", "report"]).toContain(i.kind));
  });
});

const metric = (date: string, over: Partial<MetricInput> = {}): Metric => ({ ...MetricInput.parse({ date, ...over }), id: date, createdAt: "", updatedAt: "" });
const contact = (over: Partial<Contact>): Contact => ({ ...ContactInput.parse({ name: "Ana", phone: "11987654321" }), id: "c", createdAt: "", updatedAt: "", ...over });

describe("Fase 3 · análises avançadas", () => {
  it("funil calcula taxas entre etapas", () => {
    const f = funnel([metric("2026-11-01", { reach: 1000, engagement: 100, whatsappClicks: 50, leads: 20, orders: 5 })]);
    expect(f.map((s) => s.value)).toEqual([1000, 100, 50, 20, 5]);
    expect(f[0].rate).toBeNull();
    expect(f[4].rate).toBe(0.25);
  });
  it("média por dia da semana", () => {
    const w = weekdayPerformance([metric("2026-11-27", { revenue: 300 }), metric("2026-11-20", { revenue: 100 })]); // sextas
    expect(w[5].days).toBe(2);
    expect(w[5].avgRevenue).toBe(200);
    expect(w[1].days).toBe(0);
  });
  it("curva ABC classifica pelo faturamento", () => {
    const p = (name: string, price: number, unitsSold: number) => ({ ...ProductInput.parse({ name, category: "X1", price, unitsSold, entryDate: "2026-01-01" }), id: name, createdAt: "", updatedAt: "" });
    const abc = productAbc([p("aa", 100, 80), p("bb", 10, 100), p("cc", 10, 30), p("dd", 10, 0)]);
    expect(abc.map((x) => x.cls)).toEqual(["A", "B", "C", "C"]);
  });
  it("RFM separa campeãs, novas e inativas", () => {
    const today = "2026-12-01";
    expect(rfmGroup(contact({ purchases: 5, lastPurchase: "2026-11-20", totalSpent: 900 }), today)).toBe("campeas");
    expect(rfmGroup(contact({ purchases: 1, lastPurchase: "2026-11-25" }), today)).toBe("novas");
    expect(rfmGroup(contact({ purchases: 3, lastPurchase: "2026-07-01" }), today)).toBe("perdidas");
    expect(rfmGroup(contact({ purchases: 0 }), today)).toBe("sem-compra");
  });
  it("projeção só aparece com 3+ dias e usa os dias do mês", () => {
    expect(monthProjection([metric("2026-11-01", { revenue: 100 })], 5000, "2026-11-10").projected).toBeNull();
    const p = monthProjection([metric("2026-11-01", { revenue: 100 }), metric("2026-11-02", { revenue: 100 }), metric("2026-11-03", { revenue: 100 })], 5000, "2026-11-10");
    expect(p.daysInMonth).toBe(30);
    expect(p.projected).toBe(900); // 300 em 10 dias → 30/dia × 30
  });
  it("conteúdo considera só o que foi publicado", () => {
    const item = (kind: "reels" | "post", status: "publicado" | "ideia", views: number) => ({ ...CalendarItemInput.parse({ date: "2026-11-01", kind, title: "Teste", status, resultViews: views }), id: kind + status, createdAt: "", updatedAt: "" });
    const r = contentPerformance([item("reels", "publicado", 1000), item("post", "ideia", 5000)]);
    expect(r).toHaveLength(1);
    expect(r[0].kind).toBe("reels");
  });
});

describe("Fase 3 · estratégias de crescimento", () => {
  it("todas têm os campos pedidos", () => {
    expect(STRATEGIES.length).toBeGreaterThanOrEqual(11);
    STRATEGIES.forEach((s) => {
      [s.objective, s.cost, s.difficulty, s.expected, s.timeframe, s.kpi].forEach((v) => expect(v.length).toBeGreaterThan(2));
      expect(s.how.length).toBeGreaterThanOrEqual(2);
    });
    expect(STRATEGIES.find((s) => s.id === "escassez")!.how.join(" ")).toMatch(/verdade/);
  });
  it("recomendações citam o motivo e apontam para estratégias existentes", () => {
    const lost = Array.from({ length: 4 }, (_, i) => ({ ...contact({ purchases: 2, lastPurchase: "2026-05-01" }), id: `l${i}` }));
    const recs = recommendStrategies({ metrics: [], contacts: lost, products: [], calendar: [], today: "2026-12-01" });
    expect(recs.map((r) => r.id)).toContain("recuperar");
    recs.forEach((r) => expect(STRATEGIES.some((s) => s.id === r.id)).toBe(true));
  });
});

describe("Fase 3 · automações ignoram dados simulados", () => {
  it("não cria tarefas a partir de produtos ou campanhas simuladas", () => {
    const intents = planAutomations(ctx("2026-12-01", false), {}, new Set());
    expect(intents.some((i) => i.automationId === "produto-parado" || i.automationId === "campanha-fraca")).toBe(false);
  });
});
