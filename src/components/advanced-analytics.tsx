"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useCollection, useSettings } from "@/lib/client/api";
import { addDays, brl, num, todayISO } from "@/lib/metrics";
import { contentPerformance, funnel, hourPerformance, monthProjection, productAbc, rfm, weekdayPerformance } from "@/lib/analytics";
import { Badge, Card, EmptyState, Notice, Skeleton, SourceBadge, Tabs } from "@/components/ui";

const pct = (v: number | null) => (v === null ? "—" : `${(v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);
type Range = "30" | "90" | "365";

export function AdvancedAnalytics() {
  const today = todayISO();
  const [range, setRange] = useState<Range>("90");
  const [withSim, setWithSim] = useState(false);
  const metrics = useCollection("metrics");
  const calendar = useCollection("calendar");
  const products = useCollection("products");
  const contacts = useCollection("contacts");
  const { settings } = useSettings();
  const keep = <T extends { source?: string }>(x: T) => withSim || x.source !== "simulado";
  const start = addDays(today, -(Number(range) - 1));
  const m = useMemo(() => metrics.items.filter(keep).filter((x) => x.date >= start && x.date <= today), [metrics.items, withSim, start, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const cal = useMemo(() => calendar.items.filter((c) => c.date >= start && c.date <= today), [calendar.items, start, today]);
  const prods = useMemo(() => products.items.filter(keep), [products.items, withSim]); // eslint-disable-line react-hooks/exhaustive-deps
  const cons = useMemo(() => contacts.items.filter(keep), [contacts.items, withSim]); // eslint-disable-line react-hooks/exhaustive-deps
  const hasSim = [...metrics.items, ...products.items, ...contacts.items].some((x) => x.source === "simulado");
  const loading = metrics.loading || calendar.loading || products.loading || contacts.loading;

  const fun = funnel(m);
  const week = weekdayPerformance(m);
  const bestDay = [...week].filter((w) => w.days).sort((a, b) => b.avgRevenue - a.avgRevenue)[0];
  const maxDay = Math.max(1, ...week.map((w) => w.avgRevenue));
  const content = contentPerformance(cal);
  const hours = hourPerformance(cal);
  const abc = productAbc(prods);
  const groups = rfm(cons, today);
  const proj = monthProjection(metrics.items.filter(keep), settings?.monthlyGoal ?? 0, today);

  if (loading) return <Skeleton className="h-96" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={range} onChange={setRange} options={[{ value: "30", label: "30 dias" }, { value: "90", label: "90 dias" }, { value: "365", label: "12 meses" }]} />
        {hasSim && (
          <label className="flex items-center gap-2 text-xs text-ink-soft">
            <input type="checkbox" checked={withSim} onChange={(e) => setWithSim(e.target.checked)} className="accent-rose-gold" /> Incluir dados simulados
          </label>
        )}
      </div>
      {withSim && <Notice tone="warn">Os números abaixo incluem dados simulados (exemplos). Não são resultados da loja.</Notice>}

      <Card title="Projeção do mês" subtitle="Ritmo atual dos dias registrados" action={<SourceBadge source="projecao" />}>
        {proj.projected === null ? (
          <p className="text-sm text-ink-muted">Registre pelo menos 3 dias deste mês no Dashboard para ver a projeção ({proj.recorded} registrado(s) até agora).</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-4">
            <Mini label="Vendido até hoje" value={brl(proj.sofar)} />
            <Mini label="Projeção para o mês" value={brl(proj.projected)} />
            <Mini label="Meta do mês" value={proj.goal ? brl(proj.goal) : "Defina em Configurações"} />
            <Mini label="Necessário por dia" value={proj.neededPerDay === null ? "—" : brl(proj.neededPerDay)} />
            <p className="text-[11px] text-ink-muted sm:col-span-4">Estimativa simples: média por dia × dias do mês. Não é garantia de resultado.{proj.goal ? (proj.projected >= proj.goal ? " No ritmo atual, a meta seria atingida." : " No ritmo atual, a meta não seria atingida.") : ""}</p>
          </div>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Funil de vendas" subtitle="Do alcance ao pedido, no período">
          {!m.length ? <Empty /> : (
            <div className="space-y-2">
              {fun.map((s, i) => (
                <div key={s.label}>
                  <div className="flex items-baseline justify-between text-sm"><span>{s.label}</span><span className="font-medium">{num(s.value)}</span></div>
                  <div className="mt-1 h-2 rounded-full bg-blush-50"><div className="h-2 rounded-full bg-rose-gold" style={{ width: `${Math.min(100, Math.max(2, (s.value / Math.max(1, ...fun.map((x) => x.value))) * 100))}%`, opacity: 1 - i * 0.12 }} /></div>
                  {s.rate !== null && <p className="mt-0.5 text-[11px] text-ink-muted">{pct(s.rate)} da etapa anterior</p>}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Dias da semana" subtitle={bestDay ? `Melhor dia: ${bestDay.day} (média ${brl(bestDay.avgRevenue)})` : "Média de vendas por dia"}>
          {!m.length ? <Empty /> : (
            <div className="space-y-1.5">
              {week.map((w) => (
                <div key={w.day} className="flex items-center gap-2 text-xs">
                  <span className="w-16 shrink-0 text-ink-soft">{w.day}</span>
                  <div className="h-2 flex-1 rounded-full bg-blush-50"><div className="h-2 rounded-full bg-champagne-400" style={{ width: `${(w.avgRevenue / maxDay) * 100}%` }} /></div>
                  <span className="w-20 shrink-0 text-right">{w.days ? brl(w.avgRevenue) : "—"}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Tipo de conteúdo" subtitle="Resultados anotados no calendário">
          {!content.length ? <p className="text-sm text-ink-muted">Marque conteúdos como publicados no <Link href="/calendario" className="text-rose-deep underline">Calendário</Link> e anote visualizações e vendas.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-[11px] uppercase text-ink-muted"><tr><th className="py-1">Tipo</th><th className="text-right">Qtd.</th><th className="text-right">Visualiz. média</th><th className="text-right">Vendas</th></tr></thead>
                <tbody>{content.map((c) => <tr key={c.kind} className="border-t border-blush-100"><td className="py-1.5">{c.label}</td><td className="text-right">{c.count}</td><td className="text-right">{num(Math.round(c.avgViews))}</td><td className="text-right">{c.sales}</td></tr>)}</tbody>
              </table>
            </div>
          )}
          {hours.some((h) => h.count) && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              {hours.map((h) => <Mini key={h.label} label={h.label} value={h.count ? `${num(Math.round(h.avgViews))} visualiz.` : "—"} />)}
            </div>
          )}
        </Card>

        <Card title="Clientes por comportamento (RFM)" subtitle="Recência, frequência e valor de compra">
          {!cons.length ? <p className="text-sm text-ink-muted">Cadastre clientes em <Link href="/clientes" className="text-rose-deep underline">Clientes / CRM</Link>.</p> : (
            <ul className="space-y-2">
              {groups.filter((g) => g.count).map((g) => (
                <li key={g.group} className="rounded-xl border border-blush-100 p-2.5">
                  <div className="flex items-center justify-between text-sm"><span className="font-medium">{g.label}</span><Badge tone="rose">{g.count}</Badge></div>
                  <p className="mt-0.5 text-[11px] text-ink-muted">{g.action}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Curva ABC de produtos" subtitle="Faturamento estimado = preço × unidades vendidas registradas">
        {!abc.length ? <p className="text-sm text-ink-muted">Cadastre produtos em <Link href="/produtos" className="text-rose-deep underline">Produtos</Link>.</p> : (
          <>
            <div className="mb-3 flex flex-wrap gap-2 text-xs">
              {(["A", "B", "C"] as const).map((k) => <Badge key={k} tone={k === "A" ? "green" : k === "B" ? "blue" : "neutral"}>{k}: {abc.filter((x) => x.cls === k).length} produto(s)</Badge>)}
            </div>
            <div className="max-h-80 overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-white text-left text-[11px] uppercase text-ink-muted"><tr><th className="py-1">Produto</th><th>Classe</th><th className="text-right">Faturamento</th><th className="text-right">% do total</th><th className="text-right">Estoque</th></tr></thead>
                <tbody>
                  {abc.map((p) => (
                    <tr key={p.id} className="border-t border-blush-100">
                      <td className="py-1.5">{p.name} {p.source === "simulado" && <Badge tone="gold">Simulado</Badge>}</td>
                      <td><Badge tone={p.cls === "A" ? "green" : p.cls === "B" ? "blue" : "neutral"}>{p.cls}</Badge></td>
                      <td className="text-right">{brl(p.revenue)}</td>
                      <td className="text-right">{pct(p.share)}</td>
                      <td className="text-right">{p.stock}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-[11px] text-ink-muted">A = produtos que somam 80% das vendas (nunca deixe faltar). B = próximos 15%. C = restante (bons candidatos a kits, vitrine ou promoção).</p>
          </>
        )}
      </Card>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-blush-50 p-3">
      <p className="text-[11px] text-ink-muted">{label}</p>
      <p className="font-serif text-lg">{value}</p>
    </div>
  );
}

function Empty() {
  return <EmptyState title="Sem resultados no período" text="Registre vendas, alcance e conversas no Dashboard para ver esta análise." />;
}
