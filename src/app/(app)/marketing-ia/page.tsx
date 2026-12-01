"use client";
import { useState } from "react";
import { Sparkles, Stethoscope, AlertCircle, Lightbulb, Package, Compass, ListTodo, CalendarRange, Save, Printer, History } from "lucide-react";
import { useAi, useCollection } from "@/lib/client/api";
import { ADVICE_TOPICS, type Advice, type AdviceTopic, type AiResponse, type StoreReport } from "@/lib/ai/schemas";
import { GrowthStrategies } from "@/components/growth-strategies";
import { Button, Card, CopyButton, EmptyState, EngineBadge, ErrorBox, Modal, Notice, PageHeader, Skeleton, useToast } from "@/components/ui";

function reportToText(r: StoreReport) {
  return [
    "RELATÓRIO DE MARKETING · DAY STORE",
    "",
    "1. DIAGNÓSTICO", r.diagnosis, "",
    "2. PROBLEMAS", ...r.problems.map((x) => `- ${x}`), "",
    "3. OPORTUNIDADES", ...r.opportunities.map((x) => `- ${x}`), "",
    "4. PRODUTOS PARA DIVULGAR", ...r.productsToPromote.map((x) => `- ${x.name}: ${x.reason}`), "",
    "5. ESTRATÉGIA", r.strategy, "",
    "6. PLANO PARA HOJE", ...r.todayPlan.map((x, i) => `${i + 1}. ${x}`), "",
    "7. PRÓXIMOS 7 DIAS", ...r.weekPlan.map((d) => `${d.day}: ${d.actions.join("; ")}`),
  ].join("\n");
}

export default function MarketingIaPage() {
  const report = useAi<StoreReport>();
  const adv = useAi<Advice>();
  const [topic, setTopic] = useState<AdviceTopic | null>(null);
  const saved = useCollection("saved_contents");
  const [historyOpen, setHistoryOpen] = useState(false);
  const toast = useToast();
  const r = report.result?.data;
  const pastReports = saved.items.filter((s) => s.module === "marketing-ia").sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const save = async () => {
    if (!report.result) return;
    try {
      await saved.create({ module: "marketing-ia", kind: "relatorio", title: `Relatório de ${new Date().toLocaleDateString("pt-BR")}`, payload: report.result.data, engine: report.result.engine });
      toast("Relatório salvo no histórico");
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gerente de Marketing IA"
        subtitle="Seu gerente de marketing digital: analisa catálogo, resultados, campanhas e calendário e diz o que fazer para vender mais."
        actions={
          <Button variant="secondary" icon={<History className="h-4 w-4" />} onClick={() => setHistoryOpen(true)}>
            Relatórios salvos ({pastReports.length})
          </Button>
        }
      />

      <section className="rounded-3xl border border-blush-100 bg-gradient-to-br from-white via-blush-50 to-champagne-50 p-6 text-center shadow-soft sm:p-10">
        <Sparkles className="mx-auto h-8 w-8 text-rose-gold" />
        <h2 className="mt-3 font-serif text-2xl text-ink">Diagnóstico completo em segundos</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-ink-muted">Diagnóstico, problemas, oportunidades, produtos para divulgar, estratégia, plano para hoje e para os próximos 7 dias.</p>
        <Button size="lg" variant="gold" className="mt-5 uppercase" loading={report.loading} onClick={() => report.run({ action: "analyze-store" })} icon={<Stethoscope className="h-4 w-4" />}>
          Analisar minha loja
        </Button>
      </section>

      {report.error && <ErrorBox message={report.error} onRetry={() => report.run({ action: "analyze-store" })} />}
      {report.loading && !r && (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-40" />)}
        </div>
      )}
      {r && report.result && <ReportView res={report.result} onSave={save} />}

      <Card title="Pergunte ao gerente" subtitle="Escolha um tema e receba uma recomendação baseada nos dados da loja">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(ADVICE_TOPICS) as AdviceTopic[]).map((k) => (
            <button
              key={k}
              onClick={() => {
                setTopic(k);
                adv.run({ action: "advice", topic: k });
              }}
              className={`rounded-full border px-3 py-1.5 text-xs transition ${topic === k ? "border-rose-gold bg-rose-gold text-white" : "border-blush-200 bg-white text-ink-soft hover:border-rose-gold"}`}
            >
              {ADVICE_TOPICS[k]}
            </button>
          ))}
        </div>
        <div className="mt-4">
          {adv.loading && <Skeleton className="h-32" />}
          {adv.error && <ErrorBox message={adv.error} />}
          {!adv.loading && adv.result && (
            <div className="rounded-2xl bg-blush-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif text-lg">{adv.result.data.title}</h3>
                <EngineBadge engine={adv.result.engine} />
              </div>
              <p className="mt-2 text-sm font-medium text-ink">{adv.result.data.summary}</p>
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-ink-soft">
                {adv.result.data.actions.map((a, i) => <li key={i}>{a}</li>)}
              </ol>
              <p className="mt-3 text-xs text-ink-muted"><strong>Por quê:</strong> {adv.result.data.why}</p>
            </div>
          )}
          {!adv.loading && !adv.result && !adv.error && <p className="text-sm text-ink-muted">Clique em um tema acima.</p>}
        </div>
      </Card>

      <GrowthStrategies />

      <Modal open={historyOpen} onClose={() => setHistoryOpen(false)} title="Relatórios salvos" wide>
        {pastReports.length === 0 ? (
          <EmptyState title="Nenhum relatório salvo" text="Depois de analisar a loja, clique em Salvar." />
        ) : (
          <div className="space-y-6">
            {pastReports.map((s) => (
              <details key={s.id} className="rounded-xl border border-blush-100 p-3">
                <summary className="cursor-pointer text-sm font-medium">{s.title}</summary>
                <pre className="prose-pre mt-3 text-xs text-ink-soft">{reportToText(s.payload as StoreReport)}</pre>
                <div className="mt-2 flex gap-2">
                  <CopyButton text={reportToText(s.payload as StoreReport)} />
                  <Button size="sm" variant="danger" onClick={() => saved.remove(s.id)}>Excluir</Button>
                </div>
              </details>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}

function ReportView({ res, onSave }: { res: AiResponse<StoreReport>; onSave: () => void }) {
  const r = res.data;
  return (
    <div className="space-y-4" id="relatorio">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-serif text-xl">Relatório de marketing</h2>
          <EngineBadge engine={res.engine} />
        </div>
        <div className="flex gap-2">
          <CopyButton text={reportToText(r)} label="Copiar relatório" />
          <Button size="sm" variant="secondary" icon={<Printer className="h-3.5 w-3.5" />} onClick={() => window.print()}>Imprimir</Button>
          <Button size="sm" icon={<Save className="h-3.5 w-3.5" />} onClick={onSave}>Salvar</Button>
        </div>
      </div>
      {res.warning && <Notice tone="warn">{res.warning}</Notice>}
      <Card title={<span className="flex items-center gap-2"><Stethoscope className="h-4 w-4 text-rose-gold" /> 1. Diagnóstico atual</span>}>
        <p className="text-sm leading-relaxed text-ink-soft">{r.diagnosis}</p>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card title={<span className="flex items-center gap-2"><AlertCircle className="h-4 w-4 text-red-500" /> 2. Problemas encontrados</span>}>
          <List items={r.problems} empty="Nenhum problema relevante." />
        </Card>
        <Card title={<span className="flex items-center gap-2"><Lightbulb className="h-4 w-4 text-champagne-400" /> 3. Oportunidades</span>}>
          <List items={r.opportunities} empty="—" />
        </Card>
      </div>
      <Card title={<span className="flex items-center gap-2"><Package className="h-4 w-4 text-rose-gold" /> 4. Produtos que deveriam ser divulgados</span>}>
        {r.productsToPromote.length === 0 ? <p className="text-sm text-ink-muted">Cadastre produtos para receber esta recomendação.</p> : (
          <ul className="grid gap-2 md:grid-cols-2">
            {r.productsToPromote.map((p, i) => (
              <li key={i} className="rounded-xl bg-blush-50 p-3">
                <p className="text-sm font-medium">{p.name}</p>
                <p className="mt-1 text-xs text-ink-muted">{p.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title={<span className="flex items-center gap-2"><Compass className="h-4 w-4 text-rose-gold" /> 5. Estratégia recomendada</span>}>
        <p className="text-sm leading-relaxed text-ink-soft">{r.strategy}</p>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card title={<span className="flex items-center gap-2"><ListTodo className="h-4 w-4 text-rose-gold" /> 6. Plano de ação para hoje</span>}>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink-soft">{r.todayPlan.map((x, i) => <li key={i}>{x}</li>)}</ol>
        </Card>
        <Card title={<span className="flex items-center gap-2"><CalendarRange className="h-4 w-4 text-rose-gold" /> 7. Próximos 7 dias</span>}>
          <ul className="space-y-2 text-sm">
            {r.weekPlan.map((d, i) => (
              <li key={i}>
                <p className="font-medium text-ink">{d.day}</p>
                <p className="text-xs text-ink-muted">{d.actions.join(" · ")}</p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function List({ items, empty }: { items: string[]; empty: string }) {
  if (!items.length) return <p className="text-sm text-ink-muted">{empty}</p>;
  return <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-soft">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
}
