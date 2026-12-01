"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Calculator, Wand2, Plus, Megaphone, BarChart3, Pencil, Trash2, Plug } from "lucide-react";
import { DEFAULT_ASSUMPTIONS, simulate, adDecision, adMetrics, DECISION_LABEL, type Assumptions, type Scenario } from "@/lib/ads";
import { addDays, brl, diffDays, formatDateBR, num, todayISO } from "@/lib/metrics";
import { useAi, useCollection, useStatus, api } from "@/lib/client/api";
import { AD_OBJECTIVES, AD_PLACEMENTS, type AdPlanResult } from "@/lib/ai/schemas";
import type { Ad, AdObjective, AdPlacement } from "@/lib/schemas";
import { ProductPicker, cleanRef, type ProductRef } from "@/components/product-picker";
import { Badge, Button, Card, CopyButton, EmptyState, EngineBadge, ErrorBox, Field, Input, Modal, Notice, PageHeader, Select, Skeleton, SourceBadge, Tabs, Textarea, useToast } from "@/components/ui";

const LABEL: Record<Scenario, string> = { conservador: "Cenário conservador", esperado: "Cenário esperado", otimista: "Cenário otimista" };
const parse = (v: string) => Number(v.replace(/\./g, "").replace(",", ".")) || 0;
const STATUS_TONE = { rascunho: "neutral", ativo: "green", pausado: "gold", encerrado: "dark" } as const;
const STATUS_LABEL = { rascunho: "Rascunho", ativo: "Ativo", pausado: "Pausado", encerrado: "Encerrado" } as const;

export default function AdsPage() {
  const [tab, setTab] = useState<"anuncios" | "simulador" | "meta">("anuncios");
  return (
    <div className="space-y-6">
      <PageHeader title="Gestor de Publicidade" subtitle="Planeje anúncios para Instagram, Facebook, Stories, Reels e WhatsApp, acompanhe os resultados e saiba o que fazer com cada um." />
      <Tabs value={tab} onChange={setTab} options={[{ value: "anuncios", label: "Anúncios" }, { value: "simulador", label: "Simulador de orçamento" }, { value: "meta", label: "Dados da Meta" }]} />
      {tab === "anuncios" && <AdsList />}
      {tab === "simulador" && <Simulator />}
      {tab === "meta" && <MetaData />}
    </div>
  );
}

/* ===================== Anúncios ===================== */
function AdsList() {
  const ads = useCollection("ads");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Ad | null>(null);
  const [results, setResults] = useState<Ad | null>(null);
  const toast = useToast();
  const today = todayISO();
  const list = [...ads.items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const active = ads.items.filter((a) => a.status === "ativo");
  const spend = active.reduce((s, a) => s + a.spend, 0);
  const revenue = active.reduce((s, a) => s + a.revenue, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-muted">{active.length} anúncio(s) ativo(s){active.length > 0 && ` · investido ${brl(spend)} · vendas registradas ${brl(revenue)}`}</p>
        <Button variant="gold" icon={<Wand2 className="h-4 w-4" />} onClick={() => setCreating(true)}>Planejar anúncio com IA</Button>
      </div>
      {ads.error && <ErrorBox message={ads.error} onRetry={ads.reload} />}
      {ads.loading ? <Skeleton className="h-48" /> : list.length === 0 ? (
        <EmptyState icon={<Megaphone className="h-8 w-8" />} title="Nenhum anúncio planejado" text="A IA monta objetivo, público, região, idade, interesses, criativo, texto, título, CTA, orçamento, duração e estratégia de teste." action={<Button onClick={() => setCreating(true)}>Planejar o primeiro anúncio</Button>} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {list.map((a) => {
            const m = adMetrics(a);
            const elapsed = Math.max(0, Math.min(a.days, diffDays(today, a.startDate) + 1));
            const d = a.spend > 0 ? adDecision({ spend: a.spend, revenue: a.revenue, conversations: a.conversations, days: elapsed, ctr: m.ctr }) : null;
            return (
              <div key={a.id} className="flex flex-col rounded-2xl border border-blush-100 bg-white p-4 shadow-soft" data-testid="ad-card">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium">{a.name}</p>
                    <p className="text-xs text-ink-muted">{AD_OBJECTIVES[a.objective]} · {a.placements.map((p) => AD_PLACEMENTS[p]).join(", ")}</p>
                    <p className="text-xs text-ink-muted">{brl(a.dailyBudget)}/dia · {a.days} dias a partir de {formatDateBR(a.startDate)} · total {brl(a.dailyBudget * a.days)}</p>
                  </div>
                  <Badge tone={STATUS_TONE[a.status]}>{STATUS_LABEL[a.status]}</Badge>
                </div>
                {a.spend > 0 ? (
                  <div className="mt-3">
                    <div className="mb-1 flex items-center gap-2"><p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">Resultados</p><SourceBadge source={a.resultsSource} /></div>
                    <dl className="grid grid-cols-3 gap-2 text-center sm:grid-cols-6">
                      <Mini label="Investido" value={brl(a.spend)} />
                      <Mini label="Cliques" value={num(a.clicks)} />
                      <Mini label="CTR" value={m.ctr === null ? "—" : `${(m.ctr * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`} />
                      <Mini label="Conversas" value={num(a.conversations)} />
                      <Mini label="Custo/conversa" value={m.costPerConversation === null ? "—" : brl(m.costPerConversation)} />
                      <Mini label="ROAS" value={m.roas === null ? "—" : `${m.roas.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}x`} />
                    </dl>
                    {d && (
                      <div className="mt-3 rounded-xl border border-rose-gold/30 bg-blush-50 p-3 text-sm">
                        <p className="font-medium text-rose-deep">Recomendação: {DECISION_LABEL[d.decision]}</p>
                        <p className="text-ink-soft">{d.reason}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-ink-muted">Sem resultados ainda. Depois de publicar no Gerenciador de Anúncios, registre os números aqui (ou conecte a Meta em Configurações).</p>
                )}
                <div className="mt-auto flex flex-wrap justify-end gap-1 pt-3">
                  <Select aria-label="Status do anúncio" value={a.status} onChange={(e) => ads.update(a.id, { status: e.target.value as Ad["status"] }).catch((err) => toast(err.message, "error"))} className="!w-auto !py-1 text-xs">
                    {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </Select>
                  <Button size="sm" variant="secondary" icon={<BarChart3 className="h-3.5 w-3.5" />} onClick={() => setResults(a)}>Resultados</Button>
                  <Button size="sm" variant="ghost" aria-label="Ver plano" onClick={() => setEditing(a)}><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button size="sm" variant="ghost" aria-label="Excluir" onClick={() => { if (window.confirm(`Excluir o anúncio "${a.name}"?`)) ads.remove(a.id).catch((err) => toast(err.message, "error")); }}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {creating && <PlanModal onClose={() => setCreating(false)} />}
      {editing && <PlanView ad={editing} onClose={() => setEditing(null)} />}
      {results && <ResultsModal ad={results} onClose={() => setResults(null)} />}
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-blush-50 p-2"><dt className="text-[10px] text-ink-muted">{label}</dt><dd className="text-sm font-medium">{value}</dd></div>;
}

function PlanFields({ plan }: { plan: NonNullable<Ad["plan"]> }) {
  const rows: [string, string][] = [
    ["Objetivo", plan.objective], ["Público", plan.audience], ["Região", plan.region], ["Idade", plan.ageRange],
    ["Interesses", plan.interests.join(", ")], ["Criativo", plan.creative], ["Texto principal", plan.primaryText], ["Título", plan.headline],
    ["Botão (CTA)", plan.cta], ["Orçamento", `${brl(plan.dailyBudget)} por dia, ${plan.durationDays} dias (total ${brl(plan.dailyBudget * plan.durationDays)})`],
    ["Estratégia de teste", plan.testStrategy], ["Como saber se deu certo", plan.successMetric],
  ];
  const text = rows.map(([k, v]) => `${k}: ${v}`).join("\n");
  return (
    <div className="space-y-2">
      <dl className="divide-y divide-blush-100 rounded-xl border border-blush-100">
        {rows.map(([k, v]) => (
          <div key={k} className="grid gap-1 p-2.5 text-sm sm:grid-cols-[150px,1fr]"><dt className="font-medium">{k}</dt><dd className="text-ink-soft">{v}</dd></div>
        ))}
      </dl>
      <div className="flex justify-end"><CopyButton text={text} label="Copiar plano" /></div>
    </div>
  );
}

function PlanModal({ onClose }: { onClose: () => void }) {
  const today = todayISO();
  const ai = useAi<AdPlanResult>();
  const ads = useCollection("ads");
  const toast = useToast();
  const [objective, setObjective] = useState<AdObjective>("mensagens-whatsapp");
  const [placements, setPlacements] = useState<AdPlacement[]>(["instagram-feed", "stories", "reels"]);
  const [ref, setRef] = useState<ProductRef>({});
  const [daily, setDaily] = useState("");
  const [days, setDays] = useState("");
  const [start, setStart] = useState(addDays(today, 1));
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const generate = () => {
    if (!placements.length) return toast("Escolha pelo menos um posicionamento.", "error");
    ai.run({ action: "ad-plan", objective, placements, ...cleanRef(ref), dailyBudget: parse(daily) || undefined, days: parse(days) || undefined, notes: notes || undefined });
  };
  const save = async () => {
    if (!ai.result) return;
    setSaving(true);
    const { name, plan } = ai.result.data;
    try {
      await ads.create({ name, objective, placements, productId: ref.productId ?? null, productName: ref.productName ?? "", status: "rascunho", dailyBudget: plan.dailyBudget, days: Math.max(1, Math.round(plan.durationDays)), startDate: start, plan, planEngine: ai.result.engine });
      toast("Anúncio salvo como rascunho");
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
      setSaving(false);
    }
  };
  return (
    <Modal open onClose={onClose} title="Planejar anúncio com IA" wide>
      {!ai.result ? (
        <div className="space-y-3">
          <Field label="Objetivo">
            <Select value={objective} onChange={(e) => setObjective(e.target.value as AdObjective)}>
              {Object.entries(AD_OBJECTIVES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <Field label="Onde vai aparecer">
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(AD_PLACEMENTS) as AdPlacement[]).map((p) => (
                <label key={p} className={`cursor-pointer rounded-full border px-3 py-1 text-xs ${placements.includes(p) ? "border-rose-gold bg-rose-gold text-white" : "border-blush-200 text-ink-soft"}`}>
                  <input type="checkbox" className="sr-only" checked={placements.includes(p)} onChange={(e) => setPlacements(e.target.checked ? [...placements, p] : placements.filter((x) => x !== p))} />
                  {AD_PLACEMENTS[p]}
                </label>
              ))}
            </div>
          </Field>
          <ProductPicker value={ref} onChange={setRef} />
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Orçamento por dia (R$)" hint="Vazio: a IA sugere"><Input inputMode="decimal" value={daily} onChange={(e) => setDaily(e.target.value.replace(/[^\d.,]/g, ""))} /></Field>
            <Field label="Duração (dias)" hint="Vazio: a IA sugere"><Input inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))} /></Field>
            <Field label="Início"><Input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          </div>
          <Field label="Observações (opcional)"><Textarea value={notes} maxLength={600} onChange={(e) => setNotes(e.target.value)} placeholder="Ex.: queremos trazer clientes novas para a loja física" /></Field>
          {ai.error && <ErrorBox message={ai.error} />}
          <div className="flex justify-end"><Button variant="gold" loading={ai.loading} icon={<Wand2 className="h-4 w-4" />} onClick={generate}>Gerar plano</Button></div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-serif text-xl">{ai.result.data.name}</h4><EngineBadge engine={ai.result.engine} /></div>
          {ai.result.warning && <Notice tone="warn">{ai.result.warning}</Notice>}
          <PlanFields plan={ai.result.data.plan} />
          <Notice>O sistema não publica anúncios sozinho: copie o plano para o Gerenciador de Anúncios da Meta. Os resultados possíveis estão no Simulador e são estimativas, não garantias.</Notice>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => ai.setResult(null)}>Ajustar e gerar de novo</Button>
            <Button loading={saving} icon={<Plus className="h-4 w-4" />} onClick={save}>Salvar anúncio</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function PlanView({ ad, onClose }: { ad: Ad; onClose: () => void }) {
  const ads = useCollection("ads");
  const toast = useToast();
  const [notes, setNotes] = useState(ad.notes);
  return (
    <Modal open onClose={onClose} title={ad.name} wide>
      <div className="space-y-4">
        {ad.plan ? <><div className="flex justify-end"><EngineBadge engine={ad.planEngine === "claude" ? "claude" : "regras"} /></div><PlanFields plan={ad.plan} /></> : <p className="text-sm text-ink-muted">Anúncio sem plano gerado.</p>}
        <Field label="Anotações"><Textarea value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} /></Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Fechar</Button>
          <Button onClick={() => ads.update(ad.id, { notes }).then(() => { toast("Anotações salvas"); onClose(); }).catch((e) => toast(e.message, "error"))}>Salvar anotações</Button>
        </div>
      </div>
    </Modal>
  );
}

function ResultsModal({ ad, onClose }: { ad: Ad; onClose: () => void }) {
  const ads = useCollection("ads");
  const toast = useToast();
  const fields = [["spend", "Investido (R$)"], ["impressions", "Impressões"], ["clicks", "Cliques"], ["conversations", "Conversas iniciadas"], ["sales", "Vendas"], ["revenue", "Faturamento das vendas (R$)"]] as const;
  const [f, setF] = useState<Record<string, string>>(() => Object.fromEntries(fields.map(([k]) => [k, String(ad[k] ?? 0).replace(".", ",")])));
  const [saving, setSaving] = useState(false);
  return (
    <Modal open onClose={onClose} title={`Resultados · ${ad.name}`}>
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        const data = Object.fromEntries(fields.map(([k]) => [k, k === "spend" || k === "revenue" ? parse(f[k]) : Math.round(parse(f[k]))]));
        try {
          await ads.update(ad.id, { ...data, resultsSource: "manual" });
          toast("Resultados salvos");
          onClose();
        } catch (err) {
          toast((err as Error).message, "error");
          setSaving(false);
        }
      }}>
        <p className="text-xs text-ink-muted">Copie os números do Gerenciador de Anúncios (coluna do período total do anúncio).</p>
        <div className="grid grid-cols-2 gap-3">
          {fields.map(([k, label]) => <Field key={k} label={label}><Input inputMode="decimal" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value.replace(/[^\d.,]/g, "") })} /></Field>)}
        </div>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button><Button type="submit" loading={saving}>Salvar resultados</Button></div>
      </form>
    </Modal>
  );
}

/* ===================== Dados reais da Meta ===================== */
type MetaRow = { campaign: string; spend: number; impressions: number; clicks: number; conversations: number; start: string; end: string };
function MetaData() {
  const status = useStatus();
  const [rows, setRows] = useState<MetaRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await api<MetaRow[]>("/api/integrations/meta-ads"));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };
  const total = useMemo(() => (rows ?? []).reduce((s, r) => s + r.spend, 0), [rows]);
  if (!status) return <Skeleton className="h-32" />;
  if (!status.meta) {
    return (
      <EmptyState
        icon={<Plug className="h-8 w-8" />}
        title="Meta Ads ainda não conectada"
        text="Com a conexão, os gastos, cliques e conversas dos últimos 7 dias aparecem aqui como dados reais. Enquanto isso, registre os resultados de cada anúncio manualmente."
        action={<Link href="/configuracoes#integracoes" className="rounded-xl bg-ink px-4 py-2 text-sm text-white">Ver como conectar</Link>}
      />
    );
  }
  return (
    <Card title="Campanhas na Meta · últimos 7 dias" action={<Button size="sm" loading={loading} onClick={load}>{rows ? "Atualizar" : "Buscar dados"}</Button>}>
      {error && <ErrorBox message={error} onRetry={load} />}
      {!rows && !error && <p className="text-sm text-ink-muted">Clique em “Buscar dados” para ler as campanhas da sua conta de anúncios.</p>}
      {rows && rows.length === 0 && <p className="text-sm text-ink-muted">Nenhuma campanha com gasto nos últimos 7 dias.</p>}
      {rows && rows.length > 0 && (
        <div className="overflow-x-auto">
          <p className="mb-2 flex items-center gap-2 text-sm">Total investido: <strong>{brl(total)}</strong> <SourceBadge source="real" /></p>
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="text-[11px] uppercase tracking-wider text-ink-muted"><tr><th className="py-2">Campanha</th><th className="text-right">Investido</th><th className="text-right">Impressões</th><th className="text-right">Cliques</th><th className="text-right">Conversas</th><th className="text-right">Custo/conversa</th></tr></thead>
            <tbody className="divide-y divide-blush-100">
              {rows.map((r, i) => (
                <tr key={i}><td className="py-2">{r.campaign}</td><td className="text-right">{brl(r.spend)}</td><td className="text-right">{num(r.impressions)}</td><td className="text-right">{num(r.clicks)}</td><td className="text-right">{num(r.conversations)}</td><td className="text-right">{r.conversations ? brl(r.spend / r.conversations) : "—"}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

/* ===================== Simulador ===================== */
function Simulator() {
  const [daily, setDaily] = useState("20");
  const [days, setDays] = useState("7");
  const [ticket, setTicket] = useState("89,90");
  const [a, setA] = useState<Assumptions>(DEFAULT_ASSUMPTIONS);
  const r = simulate(parse(daily), parse(days), parse(ticket), a);

  return (
    <div className="space-y-8">
      <Card title={<span className="flex items-center gap-2"><Calculator className="h-4 w-4 text-rose-gold" /> Simulador de orçamento</span>} subtitle="Estime o investimento e os resultados possíveis de um anúncio no Instagram/Facebook">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Investimento por dia (R$)"><Input inputMode="decimal" value={daily} onChange={(e) => setDaily(e.target.value.replace(/[^\d.,]/g, ""))} /></Field>
          <Field label="Duração (dias)"><Input inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))} /></Field>
          <Field label="Ticket médio (R$)"><Input inputMode="decimal" value={ticket} onChange={(e) => setTicket(e.target.value.replace(/[^\d.,]/g, ""))} /></Field>
        </div>
        <p className="mt-4 font-serif text-xl">Investimento total: {brl(r.total)}</p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {r.scenarios.map((s) => (
            <div key={s.scenario} className="rounded-2xl border border-blush-100 bg-blush-50/60 p-4">
              <div className="flex items-center justify-between"><p className="text-sm font-medium">{LABEL[s.scenario]}</p><Badge tone="rose">Projeção</Badge></div>
              <dl className="mt-3 space-y-1 text-sm">
                <div className="flex justify-between"><dt className="text-ink-muted">Pessoas alcançadas</dt><dd>{num(s.reach)}</dd></div>
                <div className="flex justify-between"><dt className="text-ink-muted">Conversas no WhatsApp</dt><dd>{num(s.conversations)}</dd></div>
                <div className="flex justify-between"><dt className="text-ink-muted">Vendas</dt><dd>{num(s.sales)}</dd></div>
                <div className="flex justify-between"><dt className="text-ink-muted">Faturamento</dt><dd>{brl(s.revenue)}</dd></div>
                <div className="flex justify-between font-medium"><dt>ROAS</dt><dd>{s.roas === null ? "—" : `${s.roas.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}x`}</dd></div>
              </dl>
            </div>
          ))}
        </div>
        <div className="mt-4"><Notice tone="warn">Estes números são <strong>estimativas</strong>, não garantias. Eles dependem do criativo, do público, da oferta e do atendimento. Ajuste as premissas abaixo com os resultados reais das suas campanhas.</Notice></div>
        <details className="mt-3">
          <summary className="cursor-pointer text-sm text-rose-deep">Premissas usadas (editáveis)</summary>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            {(Object.keys(a) as Scenario[]).map((s) => (
              <div key={s} className="space-y-2 rounded-xl border border-blush-100 p-3">
                <p className="text-xs font-medium">{LABEL[s]}</p>
                <Field label="CPM (custo por mil impressões, R$)"><Input inputMode="decimal" defaultValue={String(a[s].cpm)} onChange={(e) => setA({ ...a, [s]: { ...a[s], cpm: parse(e.target.value) } })} /></Field>
                <Field label="Custo por conversa (R$)"><Input inputMode="decimal" defaultValue={String(a[s].costPerConversation)} onChange={(e) => setA({ ...a, [s]: { ...a[s], costPerConversation: parse(e.target.value) } })} /></Field>
                <Field label="Conversas que viram venda (%)"><Input inputMode="decimal" defaultValue={String(a[s].conversionRate * 100)} onChange={(e) => setA({ ...a, [s]: { ...a[s], conversionRate: parse(e.target.value) / 100 } })} /></Field>
              </div>
            ))}
          </div>
        </details>
      </Card>

    </div>
  );
}
