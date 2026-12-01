import type { Campaign, CalendarItem, Contact, Metric, Product, SettingsInput, Task } from "@/lib/schemas";
import { addDays, campaignHealth, diffDays, filterMetrics, parseISO, previousRange, toISO, totals, type Totals } from "@/lib/metrics";

/* ===================== Datas comemorativas ===================== */

function nthWeekday(year: number, month: number, wd: number, n: number) {
  const d = new Date(Date.UTC(year, month - 1, 1));
  const shift = (wd - d.getUTCDay() + 7) % 7;
  d.setUTCDate(1 + shift + (n - 1) * 7);
  return toISO(d);
}
function lastWeekday(year: number, month: number, wd: number) {
  const d = new Date(Date.UTC(year, month, 0));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() - wd + 7) % 7));
  return toISO(d);
}

export function commemorativeDates(year: number) {
  return [
    { date: `${year}-01-01`, name: "Ano Novo" },
    { date: `${year}-03-08`, name: "Dia da Mulher" },
    { date: `${year}-03-15`, name: "Dia do Consumidor" },
    { date: nthWeekday(year, 5, 0, 2), name: "Dia das Mães" },
    { date: `${year}-06-12`, name: "Dia dos Namorados" },
    { date: `${year}-07-20`, name: "Dia do Amigo" },
    { date: `${year}-09-15`, name: "Dia do Cliente" },
    { date: `${year}-10-15`, name: "Dia do Professor" },
    { date: lastWeekday(year, 11, 5), name: "Black Friday" },
    { date: `${year}-12-25`, name: "Natal" },
    { date: `${year}-12-31`, name: "Réveillon" },
  ];
}

export function upcomingDates(today: string, withinDays = 45) {
  const y = Number(today.slice(0, 4));
  return [...commemorativeDates(y), ...commemorativeDates(y + 1)]
    .map((d) => ({ ...d, daysLeft: diffDays(d.date, today) }))
    .filter((d) => d.daysLeft >= 0 && d.daysLeft <= withinDays);
}

/* ===================== Inteligência de produtos ===================== */

export type ProductInsight = Product & {
  margin: number | null;
  daysInStock: number;
  sellThrough: number; // vendidos / (vendidos + estoque)
  tags: ("parado" | "alta-margem" | "novo" | "mais-vendido" | "ultimas-unidades" | "potencial-viral")[];
  viralScore: number;
};

const VIRAL_CATEGORIES = ["brinco", "colar", "anel", "anéis", "pulseira", "bolsa", "presilha", "piranha", "óculos", "oculos", "relógio", "choker", "kit"];

export function productInsights(products: Product[], today: string): ProductInsight[] {
  const active = products.filter((p) => p.status !== "pausado");
  const topSold = [...active].sort((a, b) => b.unitsSold - a.unitsSold).slice(0, 3).filter((p) => p.unitsSold > 0).map((p) => p.id);
  return active.map((p) => {
    const margin = p.price > 0 && p.cost > 0 ? (p.price - p.cost) / p.price : null;
    const daysInStock = Math.max(0, diffDays(today, p.entryDate));
    const sellThrough = p.unitsSold + p.stock > 0 ? p.unitsSold / (p.unitsSold + p.stock) : 0;
    const tags: ProductInsight["tags"] = [];
    if (p.stock > 0 && daysInStock >= 45 && sellThrough < 0.35) tags.push("parado");
    if (margin !== null && margin >= 0.6) tags.push("alta-margem");
    if (daysInStock <= 21) tags.push("novo");
    if (topSold.includes(p.id)) tags.push("mais-vendido");
    if (p.stock > 0 && p.stock <= 3) tags.push("ultimas-unidades");
    const cat = `${p.category} ${p.name}`.toLowerCase();
    let viralScore = 0;
    if (VIRAL_CATEGORIES.some((c) => cat.includes(c))) viralScore += 30;
    if (daysInStock <= 21) viralScore += 25;
    if (p.price > 0 && p.price <= 90) viralScore += 20;
    if (sellThrough >= 0.4) viralScore += 15;
    if (p.photoUrl) viralScore += 10;
    if (viralScore >= 60) tags.push("potencial-viral");
    return { ...p, margin, daysInStock, sellThrough, tags, viralScore };
  });
}

export function productRecommendation(p: ProductInsight): string {
  if (p.tags.includes("parado"))
    return `Está há ${p.daysInStock} dias no estoque e vendeu pouco. Recomendamos uma campanha de urgência (oferta por tempo limitado ou kit).`;
  if (p.tags.includes("ultimas-unidades")) return `Restam ${p.stock} unidades: use escassez verdadeira ("últimas peças") no Stories e no WhatsApp.`;
  if (p.tags.includes("alta-margem") && p.tags.includes("potencial-viral"))
    return "Margem elevada e cara de viral: ótimo para Reels e para uma campanha de aquisição de novas clientes.";
  if (p.tags.includes("alta-margem")) return "Possui margem elevada e pode ser usado em uma campanha de aquisição (dá para oferecer brinde ou frete).";
  if (p.tags.includes("mais-vendido")) return "Campeão de vendas: use como prova social e como âncora para vender peças complementares.";
  if (p.tags.includes("novo")) return "Chegou há pouco: aproveite o fator novidade em Reels e Stories de lançamento.";
  if (p.tags.includes("potencial-viral")) return "Tem potencial de viralização: teste um Reels curto mostrando o produto em uso.";
  return "Produto estável: inclua em kits e combinações para aumentar o ticket médio.";
}

/** Sugere kits combinando categorias diferentes, priorizando produtos parados com um campeão de vendas. */
export function suggestKits(items: ProductInsight[]) {
  const withStock = items.filter((p) => p.stock > 0);
  const anchors = [...withStock].sort((a, b) => b.unitsSold - a.unitsSold);
  const kits: { products: ProductInsight[]; total: number; suggestedPrice: number }[] = [];
  const used = new Set<string>();
  for (const anchor of anchors) {
    if (used.has(anchor.id) || kits.length >= 3) continue;
    const others = withStock
      .filter((p) => p.id !== anchor.id && !used.has(p.id) && p.category !== anchor.category)
      .sort((a, b) => Number(b.tags.includes("parado")) - Number(a.tags.includes("parado")) || b.daysInStock - a.daysInStock);
    const pick: ProductInsight[] = [anchor];
    for (const o of others) {
      if (pick.length >= 3) break;
      if (!pick.some((x) => x.category === o.category)) pick.push(o);
    }
    if (pick.length < 2) continue;
    pick.forEach((p) => used.add(p.id));
    const total = pick.reduce((a, p) => a + p.price, 0);
    kits.push({ products: pick, total, suggestedPrice: Math.floor(total * 0.88) - 0.1 });
  }
  return kits;
}

/* ===================== Contexto do negócio ===================== */

export type BusinessContext = {
  today: string;
  weekday: number;
  settings: SettingsInput;
  products: ProductInsight[];
  campaigns: (Campaign & { health: ReturnType<typeof campaignHealth> })[];
  calendarToday: CalendarItem[];
  calendarNext7: CalendarItem[];
  last30: Totals;
  prev30: Totals;
  last7: Totals;
  prev7: Totals;
  hasMetrics: boolean;
  simulatedShare: number; // % dos registros de métricas que são simulados
  contacts: { total: number; optIn: number; bySegment: Record<string, number> };
  tasksOpen: Task[];
  upcoming: ReturnType<typeof upcomingDates>;
  raw: { metrics: Metric[]; calendar: CalendarItem[]; contacts: Contact[]; campaigns: Campaign[] };
};

export function buildContext(input: {
  today: string;
  settings: SettingsInput;
  products: Product[];
  campaigns: Campaign[];
  calendar: CalendarItem[];
  metrics: Metric[];
  contacts: Contact[];
  tasks: Task[];
}): BusinessContext {
  const { today } = input;
  const r30 = { start: addDays(today, -29), end: today };
  const r7 = { start: addDays(today, -6), end: today };
  const m30 = filterMetrics(input.metrics, r30, true);
  const bySegment: Record<string, number> = {};
  const reachable = input.contacts.filter((c) => c.optIn && !c.optOut);
  reachable.forEach((c) => (bySegment[c.segment] = (bySegment[c.segment] ?? 0) + 1));
  return {
    today,
    weekday: parseISO(today).getUTCDay(),
    settings: input.settings,
    products: productInsights(input.products, today),
    campaigns: input.campaigns.map((c) => ({ ...c, health: campaignHealth(c, today) })),
    calendarToday: input.calendar.filter((c) => c.date === today),
    calendarNext7: input.calendar.filter((c) => c.date >= today && c.date <= addDays(today, 6)),
    last30: totals(m30),
    prev30: totals(filterMetrics(input.metrics, previousRange(r30), true)),
    last7: totals(filterMetrics(input.metrics, r7, true)),
    prev7: totals(filterMetrics(input.metrics, previousRange(r7), true)),
    hasMetrics: m30.length > 0,
    simulatedShare: m30.length ? m30.filter((m) => m.source === "simulado").length / m30.length : 0,
    contacts: { total: input.contacts.length, optIn: reachable.length, bySegment },
    tasksOpen: input.tasks.filter((t) => t.status !== "feita"),
    upcoming: upcomingDates(today),
    raw: { metrics: input.metrics, calendar: input.calendar, contacts: input.contacts, campaigns: input.campaigns },
  };
}

/** Resumo compacto do contexto para enviar ao modelo. */
export function contextForPrompt(c: BusinessContext) {
  const t = (x: Totals) => ({
    vendas_marketing: x.revenue,
    pedidos: x.orders,
    novos_clientes: x.newCustomers,
    alcance: x.reach,
    visualizacoes_ig: x.igViews,
    engajamento: x.engagement,
    cliques_whatsapp: x.whatsappClicks,
    leads: x.leads,
    investimento_ads: x.adSpend,
    roas: x.roas,
    crescimento_seguidores: x.followerGrowth,
    dias_com_registro: x.days,
  });
  return {
    hoje: c.today,
    loja: c.settings,
    aviso_dados: !c.hasMetrics
      ? "Não há métricas registradas nos últimos 30 dias. Não invente números; recomende começar a registrar."
      : c.simulatedShare > 0
        ? `${Math.round(c.simulatedShare * 100)}% das métricas dos últimos 30 dias são SIMULADAS (exemplo). Deixe isso claro e não trate como resultado real.`
        : "Métricas registradas pela loja.",
    metricas_30d: t(c.last30),
    metricas_30d_anteriores: t(c.prev30),
    metricas_7d: t(c.last7),
    metricas_7d_anteriores: t(c.prev7),
    produtos: c.products.slice(0, 40).map((p) => ({
      nome: p.name,
      categoria: p.category,
      preco: p.price,
      margem: p.margin !== null ? Math.round(p.margin * 100) + "%" : "sem custo informado",
      estoque: p.stock,
      vendidos: p.unitsSold,
      dias_em_estoque: p.daysInStock,
      sinais: p.tags,
    })),
    campanhas: c.campaigns.map((x) => ({
      nome: x.name,
      tipo: x.type,
      status: x.status,
      periodo: `${x.startDate} a ${x.endDate}`,
      investimento: x.spend,
      receita: x.revenue,
      vendas: x.sales,
      leads: x.leads,
      diagnostico: x.health.reason,
    })),
    calendario_hoje: c.calendarToday.map((i) => ({ tipo: i.kind, titulo: i.title, status: i.status })),
    calendario_7_dias: c.calendarNext7.length,
    contatos_whatsapp_com_consentimento: c.contacts.optIn,
    contatos_por_segmento: c.contacts.bySegment,
    tarefas_abertas: c.tasksOpen.slice(0, 10).map((x) => x.title),
    datas_comemorativas_proximas: c.upcoming.map((d) => `${d.name} (${d.date}, faltam ${d.daysLeft} dias)`),
  };
}
