import type { Campaign, DataSource, Metric } from "@/lib/schemas";

/* ===================== Datas ===================== */

export const TZ = "America/Sao_Paulo";

/** Data de hoje (AAAA-MM-DD) no fuso de São Paulo. */
export function todayISO(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function parseISO(d: string): Date {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day));
}
export function toISO(d: Date): string {
  return d.toISOString().slice(0, 10);
}
export function addDays(d: string, n: number): string {
  const x = parseISO(d);
  x.setUTCDate(x.getUTCDate() + n);
  return toISO(x);
}
export function diffDays(a: string, b: string): number {
  return Math.round((parseISO(a).getTime() - parseISO(b).getTime()) / 86_400_000);
}
export function weekday(d: string): number {
  return parseISO(d).getUTCDay(); // 0 = domingo
}
export const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
export const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

export function formatDateBR(d: string): string {
  if (!d) return "";
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}`;
}

/* ===================== Períodos ===================== */

export type PeriodKey = "hoje" | "7d" | "30d" | "mes" | "mes-anterior" | "personalizado";
export type Range = { start: string; end: string };

export const PERIOD_LABELS: Record<PeriodKey, string> = {
  hoje: "Hoje",
  "7d": "7 dias",
  "30d": "30 dias",
  mes: "Este mês",
  "mes-anterior": "Mês anterior",
  personalizado: "Personalizado",
};

export function periodRange(key: PeriodKey, today: string, custom?: Range): Range {
  switch (key) {
    case "hoje":
      return { start: today, end: today };
    case "7d":
      return { start: addDays(today, -6), end: today };
    case "30d":
      return { start: addDays(today, -29), end: today };
    case "mes":
      return { start: `${today.slice(0, 7)}-01`, end: today };
    case "mes-anterior": {
      const first = parseISO(`${today.slice(0, 7)}-01`);
      first.setUTCDate(0); // último dia do mês anterior
      const end = toISO(first);
      return { start: `${end.slice(0, 7)}-01`, end };
    }
    case "personalizado": {
      if (!custom?.start || !custom?.end) return { start: today, end: today };
      return custom.start <= custom.end ? custom : { start: custom.end, end: custom.start };
    }
  }
}

/** Período imediatamente anterior, de mesmo tamanho, para comparação. */
export function previousRange(r: Range): Range {
  const len = diffDays(r.end, r.start) + 1;
  return { start: addDays(r.start, -len), end: addDays(r.start, -1) };
}

export function inRange(d: string, r: Range) {
  return d >= r.start && d <= r.end;
}

/* ===================== Agregação ===================== */

export type Totals = {
  revenue: number;
  orders: number;
  newCustomers: number;
  reach: number;
  igViews: number;
  engagement: number;
  whatsappClicks: number;
  leads: number;
  adSpend: number;
  followersStart: number | null;
  followersEnd: number | null;
  followerGrowth: number | null;
  roas: number | null;
  cac: number | null;
  conversion: number | null; // pedidos / leads
  engagementRate: number | null; // engajamento / visualizações
  ticket: number | null;
  days: number;
  sources: Record<DataSource, number>;
};

export function filterMetrics(metrics: Metric[], r: Range, includeSimulated: boolean) {
  return metrics
    .filter((m) => inRange(m.date, r))
    .filter((m) => includeSimulated || m.source !== "simulado")
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function totals(list: Metric[]): Totals {
  const sum = (k: keyof Metric) => list.reduce((acc, m) => acc + (Number(m[k]) || 0), 0);
  const withFollowers = list.filter((m) => m.igFollowers > 0);
  const followersStart = withFollowers.length ? withFollowers[0].igFollowers : null;
  const followersEnd = withFollowers.length ? withFollowers[withFollowers.length - 1].igFollowers : null;
  const revenue = sum("revenue");
  const adSpend = sum("adSpend");
  const orders = sum("orders");
  const leads = sum("leads");
  const newCustomers = sum("newCustomers");
  const igViews = sum("igViews");
  const engagement = sum("engagement");
  const sources = { real: 0, manual: 0, simulado: 0, projecao: 0 } as Record<DataSource, number>;
  list.forEach((m) => (sources[m.source] += 1));
  return {
    revenue,
    orders,
    newCustomers,
    reach: sum("reach"),
    igViews,
    engagement,
    whatsappClicks: sum("whatsappClicks"),
    leads,
    adSpend,
    followersStart,
    followersEnd,
    followerGrowth: followersStart !== null && followersEnd !== null ? followersEnd - followersStart : null,
    roas: adSpend > 0 ? revenue / adSpend : null,
    cac: adSpend > 0 && newCustomers > 0 ? adSpend / newCustomers : null,
    conversion: leads > 0 ? orders / leads : null,
    engagementRate: igViews > 0 ? engagement / igViews : null,
    ticket: orders > 0 ? revenue / orders : null,
    days: new Set(list.map((m) => m.date)).size,
    sources,
  };
}

export function variation(curr: number | null, prev: number | null): number | null {
  if (curr === null || prev === null || prev === 0) return null;
  return (curr - prev) / Math.abs(prev);
}

export type SeriesPoint = { label: string; key: string; revenue: number; orders: number; adSpend: number; followers: number | null; views: number };

function isoWeekStart(d: string) {
  const wd = weekday(d);
  return addDays(d, wd === 0 ? -6 : 1 - wd); // semana começa na segunda
}

export function series(list: Metric[], by: "dia" | "semana" | "mes"): SeriesPoint[] {
  const map = new Map<string, SeriesPoint>();
  for (const m of list) {
    const key = by === "dia" ? m.date : by === "semana" ? isoWeekStart(m.date) : m.date.slice(0, 7);
    const label =
      by === "dia"
        ? formatDateBR(m.date).slice(0, 5)
        : by === "semana"
          ? `Sem. ${formatDateBR(key).slice(0, 5)}`
          : `${MONTHS[Number(key.slice(5, 7)) - 1].slice(0, 3)}/${key.slice(2, 4)}`;
    const p = map.get(key) ?? { key, label, revenue: 0, orders: 0, adSpend: 0, followers: null, views: 0 };
    p.revenue += m.revenue;
    p.orders += m.orders;
    p.adSpend += m.adSpend;
    p.views += m.igViews;
    if (m.igFollowers > 0) p.followers = m.igFollowers;
    map.set(key, p);
  }
  return [...map.values()].sort((a, b) => a.key.localeCompare(b.key));
}

export function originBreakdown(list: Metric[]) {
  const s = (k: keyof Metric) => list.reduce((a, m) => a + (Number(m[k]) || 0), 0);
  return [
    { name: "Instagram", value: s("originInstagram") },
    { name: "WhatsApp", value: s("originWhatsapp") },
    { name: "Loja física", value: s("originLoja") },
    { name: "Indicação", value: s("originIndicacao") },
    { name: "Anúncios", value: s("originAnuncio") },
  ].filter((o) => o.value > 0);
}

/* ===================== Campanhas ===================== */

export function campaignRoas(c: Pick<Campaign, "revenue" | "spend">) {
  return c.spend > 0 ? c.revenue / c.spend : null;
}

export type CampaignHealth = { level: "otima" | "ok" | "atencao" | "sem-dados"; reason: string };

export function campaignHealth(c: Campaign, today: string): CampaignHealth {
  if (c.status !== "ativa") return { level: "sem-dados", reason: "Campanha não está ativa" };
  const roas = campaignRoas(c);
  const elapsed = Math.max(0, diffDays(today, c.startDate));
  if (c.revenue === 0 && c.spend === 0 && c.leads === 0) {
    return elapsed >= 2
      ? { level: "atencao", reason: `Ativa há ${elapsed} dias sem resultados registrados` }
      : { level: "sem-dados", reason: "Ainda sem resultados registrados" };
  }
  if (roas !== null && roas < 1.5) return { level: "atencao", reason: `ROAS baixo (${roas.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}x): vendendo pouco para o que investe` };
  if (c.spend > 0 && c.sales === 0 && elapsed >= 3) return { level: "atencao", reason: "Investindo sem vendas registradas" };
  if (roas !== null && roas >= 4) return { level: "otima", reason: `ROAS ${roas.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}x: excelente retorno` };
  if (diffDays(c.endDate, today) <= 1 && diffDays(c.endDate, today) >= 0) return { level: "atencao", reason: "Termina amanhã: hora do reforço final" };
  return { level: "ok", reason: roas !== null ? `ROAS ${roas.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}x` : "Resultados sem investimento pago" };
}

/* ===================== Formatação ===================== */

export const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: v >= 1000 ? 0 : 2 });
export const num = (v: number) => v.toLocaleString("pt-BR");
export const pct = (v: number) => `${(v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
