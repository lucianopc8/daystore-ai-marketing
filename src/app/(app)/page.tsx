"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ArrowDownRight, ArrowUpRight, ClipboardEdit, Database, CalendarDays, TrendingUp } from "lucide-react";
import { useCollection } from "@/lib/client/api";
import {
  PERIOD_LABELS, brl, campaignHealth, campaignRoas, filterMetrics, formatDateBR, num, originBreakdown, pct, periodRange,
  previousRange, series, todayISO, totals, variation, addDays, type PeriodKey, type Range,
} from "@/lib/metrics";
import { DailyBrief } from "@/components/daily-brief";
import { MetricForm } from "@/components/metric-form";
import { TaskList } from "@/components/tasks";
import { CampaignsChart, InstagramChart, OriginChart, SalesChart } from "@/components/charts";
import { Badge, Button, Card, EmptyState, Input, Notice, Skeleton, SourceBadge, Tabs } from "@/components/ui";
import { KIND_INFO } from "@/components/calendar-meta";

export default function DashboardPage() {
  const today = todayISO();
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const [custom, setCustom] = useState<Range>({ start: addDays(today, -13), end: today });
  const [includeSim, setIncludeSim] = useState(true);
  const [salesBy, setSalesBy] = useState<"dia" | "semana" | "mes">("dia");
  const [formOpen, setFormOpen] = useState(false);

  const metrics = useCollection("metrics");
  const campaigns = useCollection("campaigns");
  const products = useCollection("products");
  const calendar = useCollection("calendar");

  const range = periodRange(period, today, custom);
  const current = useMemo(() => filterMetrics(metrics.items, range, includeSim), [metrics.items, range.start, range.end, includeSim]); // eslint-disable-line react-hooks/exhaustive-deps
  const prev = useMemo(() => filterMetrics(metrics.items, previousRange(range), includeSim), [metrics.items, range.start, range.end, includeSim]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = totals(current);
  const p = totals(prev);
  const simCount = metrics.items.filter((m) => m.source === "simulado").length;

  const activeCampaigns = campaigns.items.filter((c) => c.status === "ativa");
  const campChart = campaigns.items
    .filter((c) => includeSim || c.resultsSource !== "simulado")
    .filter((c) => c.revenue > 0 || c.spend > 0)
    .slice(-8)
    .map((c) => ({ name: c.name, revenue: c.revenue, spend: c.spend }));
  const bestCampaigns = [...campaigns.items]
    .filter((c) => (includeSim || c.resultsSource !== "simulado") && campaignRoas(c) !== null)
    .sort((a, b) => (campaignRoas(b) ?? 0) - (campaignRoas(a) ?? 0))
    .slice(0, 3);

  const promoted = useMemo(() => {
    const count = new Map<string, number>();
    calendar.items.forEach((i) => i.productId && count.set(i.productId, (count.get(i.productId) ?? 0) + 1));
    campaigns.items.forEach((c) => c.productIds.forEach((id) => count.set(id, (count.get(id) ?? 0) + 1)));
    return [...count.entries()]
      .map(([id, n]) => ({ p: products.items.find((x) => x.id === id), n }))
      .filter((x) => x.p)
      .sort((a, b) => b.n - a.n)
      .slice(0, 5);
  }, [calendar.items, campaigns.items, products.items]);
  const bestSellers = [...products.items].filter((x) => includeSim || x.source !== "simulado").filter((x) => x.unitsSold > 0).sort((a, b) => b.unitsSold - a.unitsSold).slice(0, 5);
  const week = calendar.items.filter((i) => i.date >= today && i.date <= addDays(today, 6)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  const kpis: { label: string; value: string; delta?: number | null; hint?: string; invert?: boolean }[] = [
    { label: "Vendas pelo marketing", value: brl(t.revenue), delta: variation(t.revenue, p.revenue) },
    { label: "Clientes alcançados", value: num(t.reach), delta: variation(t.reach, p.reach) },
    { label: "Visualizações no Instagram", value: num(t.igViews), delta: variation(t.igViews, p.igViews) },
    { label: "Crescimento de seguidores", value: t.followerGrowth === null ? "—" : `${t.followerGrowth >= 0 ? "+" : ""}${num(t.followerGrowth)}`, hint: t.followersEnd ? `${num(t.followersEnd)} seguidores` : "Registre o total de seguidores" },
    { label: "Engajamento", value: t.engagementRate === null ? "—" : pct(t.engagementRate), hint: `${num(t.engagement)} interações`, delta: variation(t.engagementRate, p.engagementRate) },
    { label: "Cliques no WhatsApp", value: num(t.whatsappClicks), delta: variation(t.whatsappClicks, p.whatsappClicks) },
    { label: "Campanhas ativas", value: String(activeCampaigns.length), hint: `${campaigns.items.length} no total` },
    { label: "Leads captados", value: num(t.leads), delta: variation(t.leads, p.leads) },
    { label: "Conversão de clientes", value: t.conversion === null ? "—" : pct(t.conversion), hint: "Pedidos ÷ leads", delta: variation(t.conversion, p.conversion) },
    { label: "Investimento em anúncios", value: brl(t.adSpend), delta: variation(t.adSpend, p.adSpend), invert: true },
    { label: "ROAS", value: t.roas === null ? "—" : `${t.roas.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}x`, hint: "Vendas do marketing ÷ investimento em anúncios", delta: variation(t.roas, p.roas) },
    { label: "Custo por cliente", value: t.cac === null ? "—" : brl(t.cac), hint: "Investimento ÷ clientes novos", delta: variation(t.cac, p.cac), invert: true },
  ];

  const loading = metrics.loading || campaigns.loading;

  return (
    <div className="space-y-6">
      <DailyBrief />

      {/* Filtros */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-serif text-2xl text-ink">Desempenho do marketing</h1>
          <p className="text-xs text-ink-muted">
            {formatDateBR(range.start)} a {formatDateBR(range.end)} · comparado com os {Math.max(1, t.days || 1)} dia(s) anteriores equivalentes
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Tabs value={period} onChange={setPeriod} options={(Object.keys(PERIOD_LABELS) as PeriodKey[]).map((k) => ({ value: k, label: PERIOD_LABELS[k] }))} />
          <Button size="sm" icon={<ClipboardEdit className="h-4 w-4" />} onClick={() => setFormOpen(true)}>
            Registrar resultados
          </Button>
        </div>
      </div>
      {period === "personalizado" && (
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-xs text-ink-muted">
            De
            <Input type="date" value={custom.start} onChange={(e) => setCustom({ ...custom, start: e.target.value })} className="mt-1 !w-auto" />
          </label>
          <label className="text-xs text-ink-muted">
            Até
            <Input type="date" value={custom.end} onChange={(e) => setCustom({ ...custom, end: e.target.value })} className="mt-1 !w-auto" />
          </label>
        </div>
      )}

      {/* Origem dos dados */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
        <Database className="h-4 w-4" /> Origem dos dados no período:
        <SourceBadge source="real" /> {t.sources.real}
        <SourceBadge source="manual" /> {t.sources.manual}
        <SourceBadge source="simulado" /> {t.sources.simulado}
        {simCount > 0 && (
          <label className="ml-2 flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" checked={includeSim} onChange={(e) => setIncludeSim(e.target.checked)} className="accent-rose-gold" />
            incluir dados simulados
          </label>
        )}
      </div>
      {includeSim && t.sources.simulado > 0 && (
        <Notice tone="warn">
          Parte dos números abaixo são <strong>simulados</strong> (exemplos para conhecer o sistema). Eles não são resultados da loja. Apague-os em{" "}
          <Link href="/configuracoes" className="underline">Configurações</Link> quando começar a registrar dados reais.
        </Notice>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 12 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
        </div>
      ) : metrics.items.length === 0 ? (
        <EmptyState
          icon={<TrendingUp className="h-8 w-8" />}
          title="Ainda não há resultados registrados"
          text="Registre os números do dia (leva 2 minutos) para acompanhar vendas, Instagram, WhatsApp e anúncios. Se quiser só conhecer o sistema, carregue dados simulados em Configurações."
          action={<Button onClick={() => setFormOpen(true)}>Registrar resultados de hoje</Button>}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {kpis.map((k) => (
            <Kpi key={k.label} {...k} />
          ))}
        </div>
      )}

      {/* Gráficos */}
      {metrics.items.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Vendas" subtitle="Vendas geradas pelo marketing" action={<Tabs value={salesBy} onChange={setSalesBy} options={[{ value: "dia", label: "Por dia" }, { value: "semana", label: "Por semana" }, { value: "mes", label: "Por mês" }]} />}>
            {current.length ? <SalesChart data={series(current, salesBy)} /> : <EmptyState title="Sem dados no período" />}
          </Card>
          <Card title="Crescimento do Instagram" subtitle="Seguidores e visualizações">
            {current.length ? <InstagramChart data={series(current, "dia")} /> : <EmptyState title="Sem dados no período" />}
          </Card>
          <Card title="Desempenho e comparativo de campanhas" subtitle="Receita x investimento por campanha">
            {campChart.length ? <CampaignsChart data={campChart} /> : <EmptyState title="Nenhuma campanha com resultados" text="Registre receita e investimento nas campanhas." />}
          </Card>
          <Card title="Origem das clientes" subtitle="De onde vieram as clientes que compraram">
            {originBreakdown(current).length ? <OriginChart data={originBreakdown(current)} /> : <EmptyState title="Sem origem registrada no período" />}
          </Card>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Campanhas ativas" action={<Link href="/campanhas" className="text-xs text-rose-deep hover:underline">Ver todas</Link>}>
          {activeCampaigns.length === 0 ? (
            <EmptyState title="Nenhuma campanha ativa" action={<Link href="/campanhas"><Button size="sm" variant="gold">Criar campanha com IA</Button></Link>} />
          ) : (
            <ul className="space-y-2">
              {activeCampaigns.map((c) => {
                const h = campaignHealth(c, today);
                return (
                  <li key={c.id}>
                    <Link href={`/campanhas/${c.id}`} className="block rounded-xl border border-blush-100 p-3 hover:bg-blush-50">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-medium">{c.name}</p>
                        <Badge tone={h.level === "atencao" ? "red" : h.level === "otima" ? "green" : "neutral"}>{h.level === "atencao" ? "atenção" : h.level === "otima" ? "ótima" : "ok"}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-ink-muted">{h.reason}</p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {bestCampaigns.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-ink-muted">Performando melhor (ROAS)</p>
              {bestCampaigns.map((c, i) => (
                <p key={c.id} className="flex justify-between text-sm">
                  <span className="truncate">{i + 1}. {c.name}</span>
                  <span className="font-medium text-rose-deep">{campaignRoas(c)!.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}x</span>
                </p>
              ))}
            </div>
          )}
        </Card>

        <Card title="Tarefas do dia" subtitle="Ordenadas por prioridade e potencial de venda">
          <div id="tarefas" />
          <TaskList onlyToday />
        </Card>

        <Card title="Próximos 7 dias" action={<Link href="/calendario" className="text-xs text-rose-deep hover:underline">Abrir calendário</Link>}>
          {week.length === 0 ? (
            <EmptyState icon={<CalendarDays className="h-6 w-6" />} title="Nada planejado" action={<Link href="/calendario"><Button size="sm" variant="gold">Montar calendário com IA</Button></Link>} />
          ) : (
            <ul className="space-y-2">
              {week.slice(0, 8).map((i) => (
                <li key={i.id} className="flex items-start gap-2 text-sm">
                  <span className={clsx("mt-1 h-2 w-2 shrink-0 rounded-full", KIND_INFO[i.kind].dot)} />
                  <span className="min-w-0">
                    <span className="text-xs text-ink-muted">{i.date === today ? "Hoje" : formatDateBR(i.date).slice(0, 5)} {i.time}</span>
                    <span className="block truncate">{i.title}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Produtos mais divulgados" subtitle="Quantas vezes aparecem no calendário e nas campanhas">
          {promoted.length === 0 ? <EmptyState title="Nenhum produto vinculado a conteúdos ainda" /> : (
            <ul className="space-y-2 text-sm">
              {promoted.map(({ p, n }) => (
                <li key={p!.id} className="flex justify-between"><span>{p!.name}</span><span className="text-ink-muted">{n}x</span></li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Produtos mais vendidos" subtitle="Unidades vendidas registradas no catálogo">
          {bestSellers.length === 0 ? <EmptyState title="Sem vendas registradas nos produtos" action={<Link href="/produtos"><Button size="sm" variant="secondary">Ir para Produtos</Button></Link>} /> : (
            <ul className="space-y-2 text-sm">
              {bestSellers.map((x) => (
                <li key={x.id} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 truncate">{x.name} {x.source === "simulado" && <SourceBadge source="simulado" />}</span>
                  <span className="text-ink-muted">{num(x.unitsSold)} un.</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <MetricForm open={formOpen} onClose={() => setFormOpen(false)} />
    </div>
  );
}

function Kpi({ label, value, delta, hint, invert }: { label: string; value: string; delta?: number | null; hint?: string; invert?: boolean }) {
  const good = delta !== undefined && delta !== null && (invert ? delta < 0 : delta > 0);
  return (
    <div className="rounded-2xl border border-blush-100 bg-white p-3.5 shadow-soft">
      <p className="text-[11px] leading-tight text-ink-muted">{label}</p>
      <p className="mt-1.5 font-serif text-xl text-ink">{value}</p>
      <div className="mt-1 flex min-h-[16px] items-center gap-1 text-[11px]">
        {delta !== undefined && delta !== null && (
          <span className={clsx("flex items-center", good ? "text-emerald-600" : "text-red-600")}>
            {delta >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
            {pct(Math.abs(delta))}
          </span>
        )}
        {hint && <span className="truncate text-ink-muted">{hint}</span>}
      </div>
    </div>
  );
}
