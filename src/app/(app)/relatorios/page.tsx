"use client";
import { useMemo, useState } from "react";
import { FileText, CheckCircle2, XCircle, Lightbulb, ListTodo, Printer, Save, History, Wand2 } from "lucide-react";
import { useAi, useCollection } from "@/lib/client/api";
import { addDays, brl, filterMetrics, formatDateBR, num, todayISO, totals } from "@/lib/metrics";
import { REPORT_PERIODS, type ReportPeriod, type SmartReport } from "@/lib/ai/schemas";
import { AdvancedAnalytics } from "@/components/advanced-analytics";
import { Badge, Button, Card, CopyButton, EmptyState, EngineBadge, ErrorBox, Modal, Notice, PageHeader, Skeleton, Tabs, useToast } from "@/components/ui";

const LEN: Record<ReportPeriod, number> = { diario: 1, semanal: 7, mensal: 30 };

function reportToText(r: SmartReport) {
  return [
    r.title.toUpperCase(), "", r.summary, "",
    "O QUE FUNCIONOU", ...r.worked.map((x) => `- ${x}`), "",
    "O QUE NÃO FUNCIONOU", ...r.notWorked.map((x) => `- ${x}`), "",
    "OPORTUNIDADES", ...r.opportunities.map((x) => `- ${x}`), "",
    "AÇÕES PRINCIPAIS", ...r.actions.map((x, i) => `${i + 1}. ${x}`),
  ].join("\n");
}

export default function ReportsPage() {
  const today = todayISO();
  const [view, setView] = useState<"relatorio" | "analises">("relatorio");
  const [period, setPeriod] = useState<ReportPeriod>("semanal");
  const ai = useAi<SmartReport>();
  const metrics = useCollection("metrics");
  const calendar = useCollection("calendar");
  const saved = useCollection("saved_contents");
  const toast = useToast();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [shown, setShown] = useState<{ data: SmartReport; engine: "claude" | "regras"; warning?: string } | null>(null);

  const range = { start: addDays(today, -(LEN[period] - 1)), end: today };
  const m = useMemo(() => filterMetrics(metrics.items, range, true), [metrics.items, range.start, range.end]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = totals(m);
  const simulated = m.some((x) => x.source === "simulado");
  const content = calendar.items
    .filter((c) => c.date >= range.start && c.date <= range.end && (c.status === "publicado" || c.status === "analisado"))
    .sort((a, b) => (b.resultViews ?? 0) - (a.resultViews ?? 0));
  const past = saved.items.filter((s) => s.module === "relatorios").sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const generate = async () => {
    const r = await ai.run({ action: "report", period });
    if (r) setShown({ data: r.data, engine: r.engine, warning: r.warning });
  };
  const save = async () => {
    if (!shown) return;
    try {
      await saved.create({ module: "relatorios", kind: period, title: shown.data.title, payload: shown.data, engine: shown.engine });
      toast("Relatório salvo no histórico");
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Relatórios inteligentes"
        subtitle="O que funcionou, o que não funcionou, oportunidades e as ações principais, em linguagem simples."
        actions={<Button variant="secondary" icon={<History className="h-4 w-4" />} onClick={() => setHistoryOpen(true)}>Salvos ({past.length})</Button>}
      />
      <Tabs value={view} onChange={setView} options={[{ value: "relatorio", label: "Relatório inteligente" }, { value: "analises", label: "Análises avançadas" }]} />
      {view === "analises" ? <AdvancedAnalytics /> : <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={period} onChange={(p) => { setPeriod(p); setShown(null); }} options={(Object.keys(REPORT_PERIODS) as ReportPeriod[]).map((k) => ({ value: k, label: REPORT_PERIODS[k] }))} />
        <Button variant="gold" loading={ai.loading} icon={<Wand2 className="h-4 w-4" />} onClick={generate}>Gerar {REPORT_PERIODS[period].toLowerCase()}</Button>
      </div>

      <Card title={`Números do período · ${formatDateBR(range.start)}${LEN[period] > 1 ? ` a ${formatDateBR(range.end)}` : ""}`} action={simulated ? <Badge tone="gold">Inclui dados simulados</Badge> : m.length ? <Badge tone="green">Dados registrados</Badge> : undefined}>
        {metrics.loading ? <Skeleton className="h-20" /> : !m.length ? (
          <p className="text-sm text-ink-muted">Nenhum resultado registrado neste período. Registre as vendas e visualizações no Dashboard.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Stat label="Vendas (marketing)" value={brl(t.revenue)} />
            <Stat label="Pedidos" value={num(t.orders)} />
            <Stat label="Visualizações IG" value={num(t.igViews)} />
            <Stat label="Cliques WhatsApp" value={num(t.whatsappClicks)} />
            <Stat label="Investimento ads" value={brl(t.adSpend)} />
            <Stat label="Retorno (ROAS)" value={t.roas !== null ? `${t.roas.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}x` : "—"} />
          </div>
        )}
      </Card>

      {ai.error && <ErrorBox message={ai.error} onRetry={generate} />}
      {ai.loading && <Skeleton className="h-72" />}
      {!ai.loading && !shown && !ai.error && <EmptyState icon={<FileText className="h-8 w-8" />} title="Escolha o período e gere o relatório" text="O relatório usa os resultados registrados, o calendário, as campanhas, os produtos e os clientes." />}
      {!ai.loading && shown && <ReportView r={shown.data} engine={shown.engine} warning={shown.warning} onSave={save} />}

      <Card title="Conteúdos publicados no período" subtitle="Anote visualizações e vendas no calendário (abra o conteúdo publicado) para saber o que funciona.">
        {calendar.loading ? <Skeleton className="h-24" /> : content.length === 0 ? (
          <p className="text-sm text-ink-muted">Nenhum conteúdo marcado como publicado neste período.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="text-[11px] uppercase tracking-wider text-ink-muted"><tr><th className="py-2">Data</th><th>Conteúdo</th><th className="text-right">Visualizações</th><th className="text-right">Interações</th><th className="text-right">Vendas</th></tr></thead>
              <tbody className="divide-y divide-blush-100">
                {content.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2 text-ink-muted">{formatDateBR(c.date).slice(0, 5)}</td>
                    <td className="max-w-[260px] truncate"><Badge className="mr-1.5">{c.kind}</Badge>{c.title}</td>
                    <td className="text-right">{c.resultViews ? num(c.resultViews) : <span className="text-ink-muted">—</span>}</td>
                    <td className="text-right">{c.resultEngagement ? num(c.resultEngagement) : <span className="text-ink-muted">—</span>}</td>
                    <td className="text-right">{c.resultSales ? num(c.resultSales) : <span className="text-ink-muted">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      </>}

      <Modal open={historyOpen} onClose={() => setHistoryOpen(false)} title="Relatórios salvos">
        {past.length === 0 ? <p className="text-sm text-ink-muted">Nenhum relatório salvo ainda.</p> : (
          <ul className="divide-y divide-blush-100">
            {past.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span>{s.title} <span className="text-xs text-ink-muted">· salvo em {new Date(s.createdAt).toLocaleDateString("pt-BR")}</span></span>
                <Button size="sm" variant="secondary" onClick={() => { setShown({ data: s.payload as SmartReport, engine: s.engine }); setHistoryOpen(false); }}>Abrir</Button>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-blush-50 p-3">
      <p className="text-[11px] text-ink-muted">{label}</p>
      <p className="font-serif text-lg">{value}</p>
    </div>
  );
}

function ReportView({ r, engine, warning, onSave }: { r: SmartReport; engine: "claude" | "regras"; warning?: string; onSave: () => void }) {
  const sections = [
    { title: "O que funcionou", items: r.worked, icon: <CheckCircle2 className="h-4 w-4 text-emerald-600" /> },
    { title: "O que não funcionou", items: r.notWorked, icon: <XCircle className="h-4 w-4 text-red-500" /> },
    { title: "Oportunidades", items: r.opportunities, icon: <Lightbulb className="h-4 w-4 text-amber-500" /> },
  ];
  return (
    <Card
      title={r.title}
      action={
        <div className="flex flex-wrap gap-2 print:hidden">
          <EngineBadge engine={engine} />
          <CopyButton text={reportToText(r)} />
          <Button size="sm" variant="secondary" icon={<Save className="h-3.5 w-3.5" />} onClick={onSave}>Salvar</Button>
          <Button size="sm" variant="secondary" icon={<Printer className="h-3.5 w-3.5" />} onClick={() => window.print()}>Imprimir</Button>
        </div>
      }
    >
      {warning && <div className="mb-3"><Notice tone="warn">{warning}</Notice></div>}
      <p className="rounded-xl bg-gradient-to-br from-blush-50 to-champagne-50 p-4 text-sm leading-relaxed text-ink">{r.summary}</p>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {sections.map((s) => (
          <div key={s.title} className="rounded-xl border border-blush-100 p-3">
            <p className="mb-2 flex items-center gap-1.5 text-sm font-medium">{s.icon}{s.title}</p>
            <ul className="list-disc space-y-1 pl-5 text-sm text-ink-soft">{s.items.map((x, i) => <li key={i}>{x}</li>)}</ul>
          </div>
        ))}
      </div>
      <div className="mt-4 rounded-xl border border-rose-gold/40 p-3">
        <p className="mb-2 flex items-center gap-1.5 text-sm font-medium"><ListTodo className="h-4 w-4 text-rose-gold" /> Ações principais</p>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-ink-soft">{r.actions.map((x, i) => <li key={i}>{x}</li>)}</ol>
      </div>
    </Card>
  );
}
