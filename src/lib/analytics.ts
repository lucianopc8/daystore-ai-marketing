import type { CalendarItem, CalendarKind, Contact, Metric, Product } from "@/lib/schemas";
import { addDays, diffDays, totals, weekday, WEEKDAYS } from "@/lib/metrics";

/** Análises avançadas: funções puras sobre os dados registrados (reais, manuais ou simulados — quem chama decide o filtro). */

export type FunnelStep = { label: string; value: number; rate: number | null };
/** Funil: alcance → engajamento → cliques no WhatsApp → leads → pedidos. rate = % em relação à etapa anterior. */
export function funnel(metrics: Metric[]): FunnelStep[] {
  const t = totals(metrics);
  const steps: [string, number][] = [
    ["Pessoas alcançadas", t.reach],
    ["Engajamentos", t.engagement],
    ["Cliques no WhatsApp", t.whatsappClicks],
    ["Conversas / leads", t.leads],
    ["Pedidos", t.orders],
  ];
  return steps.map(([label, value], i) => ({ label, value, rate: i === 0 || !steps[i - 1][1] ? null : value / steps[i - 1][1] }));
}

export type WeekdayRow = { day: string; index: number; days: number; revenue: number; avgRevenue: number; avgReach: number; avgOrders: number };
/** Média por dia da semana (apenas dias com registro). */
export function weekdayPerformance(metrics: Metric[]): WeekdayRow[] {
  const rows = WEEKDAYS.map((day, index) => ({ day, index, days: 0, revenue: 0, reach: 0, orders: 0 }));
  metrics.forEach((m) => {
    const r = rows[weekday(m.date)];
    r.days += 1; r.revenue += m.revenue; r.reach += m.reach; r.orders += m.orders;
  });
  return rows.map((r) => ({ day: r.day, index: r.index, days: r.days, revenue: r.revenue, avgRevenue: r.days ? r.revenue / r.days : 0, avgReach: r.days ? r.reach / r.days : 0, avgOrders: r.days ? r.orders / r.days : 0 }));
}

export const KIND_LABEL: Record<CalendarKind, string> = { post: "Post no feed", story: "Stories", reels: "Reels", campanha: "Campanha", promocao: "Promoção", anuncio: "Anúncio", whatsapp: "WhatsApp" };
export type ContentRow = { kind: CalendarKind; label: string; count: number; avgViews: number; avgEngagement: number; sales: number; salesPerPost: number };
/** Desempenho por tipo de conteúdo publicado (resultados anotados no calendário). */
export function contentPerformance(items: CalendarItem[]): ContentRow[] {
  const pub = items.filter((c) => c.status === "publicado" || c.status === "analisado");
  const map = new Map<CalendarKind, ContentRow>();
  pub.forEach((c) => {
    const r = map.get(c.kind) ?? { kind: c.kind, label: KIND_LABEL[c.kind], count: 0, avgViews: 0, avgEngagement: 0, sales: 0, salesPerPost: 0 };
    r.count += 1; r.avgViews += c.resultViews; r.avgEngagement += c.resultEngagement; r.sales += c.resultSales;
    map.set(c.kind, r);
  });
  return [...map.values()]
    .map((r) => ({ ...r, avgViews: r.avgViews / r.count, avgEngagement: r.avgEngagement / r.count, salesPerPost: r.sales / r.count }))
    .sort((a, b) => b.salesPerPost - a.salesPerPost || b.avgViews - a.avgViews);
}

/** Melhor horário de publicação: média de visualizações por faixa de horário (só conteúdos com hora definida). */
export function hourPerformance(items: CalendarItem[]) {
  const bands = [
    { label: "Manhã (6h–11h)", from: 6, to: 11 },
    { label: "Almoço (12h–14h)", from: 12, to: 14 },
    { label: "Tarde (15h–17h)", from: 15, to: 17 },
    { label: "Noite (18h–23h)", from: 18, to: 23 },
  ].map((b) => ({ ...b, count: 0, views: 0, sales: 0 }));
  items.filter((c) => (c.status === "publicado" || c.status === "analisado") && c.time).forEach((c) => {
    const h = Number(c.time.slice(0, 2));
    const b = bands.find((x) => h >= x.from && h <= x.to);
    if (b) { b.count += 1; b.views += c.resultViews; b.sales += c.resultSales; }
  });
  return bands.map((b) => ({ label: b.label, count: b.count, avgViews: b.count ? b.views / b.count : 0, sales: b.sales }));
}

export type AbcRow = { id: string; name: string; revenue: number; share: number; cumulative: number; cls: "A" | "B" | "C"; stock: number; source: Product["source"] };
/** Curva ABC: A = produtos que somam até 80% do faturamento, B até 95%, C o resto. */
export function productAbc(products: Product[]): AbcRow[] {
  const list = products.map((p) => ({ p, revenue: p.price * p.unitsSold })).sort((a, b) => b.revenue - a.revenue);
  const total = list.reduce((s, x) => s + x.revenue, 0);
  let acc = 0;
  return list.map(({ p, revenue }) => {
    const before = acc;
    acc += revenue;
    const share = total ? revenue / total : 0;
    const cls: AbcRow["cls"] = !total || revenue === 0 ? "C" : before / total < 0.8 ? "A" : before / total < 0.95 ? "B" : "C";
    return { id: p.id, name: p.name, revenue, share, cumulative: total ? acc / total : 0, cls, stock: p.stock, source: p.source };
  });
}

export type RfmGroup = "campeas" | "fieis" | "em-risco" | "novas" | "perdidas" | "sem-compra";
export const RFM_LABEL: Record<RfmGroup, { label: string; action: string }> = {
  campeas: { label: "Campeãs", action: "Tratar como VIP: novidades em primeira mão e convite para indicar amigas." },
  fieis: { label: "Fiéis", action: "Manter contato frequente e sugerir peças que combinam com o que já compraram." },
  novas: { label: "Novas", action: "Agradecer a compra e mostrar como combinar a peça; incentivar a 2ª compra." },
  "em-risco": { label: "Em risco", action: "Mensagem pessoal com novidades do estilo delas antes que esfriem." },
  perdidas: { label: "Inativas", action: "Campanha de recuperação com consentimento e opção de sair." },
  "sem-compra": { label: "Sem compra ainda", action: "Responder dúvidas e convidar para conhecer a loja." },
};
/** Segmentação RFM simplificada (recência, frequência e valor). */
export function rfmGroup(c: Contact, today: string): RfmGroup {
  if (!c.purchases || !c.lastPurchase) return "sem-compra";
  const days = diffDays(today, c.lastPurchase);
  if (days > 90) return "perdidas";
  if (days > 45) return c.purchases >= 2 ? "em-risco" : "perdidas";
  if (c.purchases >= 4 || c.totalSpent >= 600) return "campeas";
  if (c.purchases >= 2) return "fieis";
  return "novas";
}
export function rfm(contacts: Contact[], today: string) {
  const groups = (Object.keys(RFM_LABEL) as RfmGroup[]).map((g) => ({ group: g, ...RFM_LABEL[g], count: 0, spent: 0 }));
  contacts.forEach((c) => {
    const g = groups.find((x) => x.group === rfmGroup(c, today))!;
    g.count += 1; g.spent += c.totalSpent;
  });
  return groups;
}

/**
 * PROJEÇÃO (não é garantia): faturamento do mês pelo ritmo médio dos dias com registro.
 * Retorna null se houver menos de 3 dias registrados no mês.
 */
export function monthProjection(metrics: Metric[], goal: number, today: string) {
  const start = `${today.slice(0, 8)}01`;
  const month = metrics.filter((m) => m.date >= start && m.date <= today);
  const elapsed = diffDays(today, start) + 1;
  const daysInMonth = diffDays(`${addDays(start, 32).slice(0, 8)}01`, start);
  const sofar = month.reduce((s, m) => s + m.revenue, 0);
  if (month.length < 3) return { sofar, elapsed, daysInMonth, projected: null, goal, neededPerDay: null, recorded: month.length };
  const perDay = sofar / elapsed;
  const projected = Math.round(perDay * daysInMonth);
  const left = daysInMonth - elapsed;
  return { sofar, elapsed, daysInMonth, projected, goal, neededPerDay: goal && left > 0 ? Math.max(0, (goal - sofar) / left) : null, recorded: month.length };
}
