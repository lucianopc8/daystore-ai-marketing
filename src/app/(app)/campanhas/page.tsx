"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Wand2, Plus, Megaphone } from "lucide-react";
import { useAi, useCollection } from "@/lib/client/api";
import { addDays, brl, campaignHealth, campaignRoas, formatDateBR, todayISO } from "@/lib/metrics";
import { CAMPAIGN_TYPES, channelToKind, resolvePlanDate } from "@/lib/campaigns";
import type { CampaignResult } from "@/lib/ai/schemas";
import type { Campaign, CampaignType } from "@/lib/schemas";
import { upcomingDates } from "@/lib/ai/context";
import { CampaignPlanView } from "@/components/campaign-plan";
import { Badge, Button, EmptyState, EngineBadge, ErrorBox, Field, Input, Modal, Notice, PageHeader, Select, Skeleton, SourceBadge, Tabs, Textarea, useToast } from "@/components/ui";

const STATUS_TONE = { rascunho: "neutral", ativa: "green", pausada: "gold", encerrada: "dark" } as const;

export default function CampaignsPage() {
  const { items, loading, error, reload } = useCollection("campaigns");
  const [filter, setFilter] = useState<"todas" | Campaign["status"]>("todas");
  const [aiOpen, setAiOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const today = todayISO();
  const list = items.filter((c) => filter === "todas" || c.status === filter).sort((a, b) => b.startDate.localeCompare(a.startDate));
  const upcoming = upcomingDates(today, 60);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Central de Campanhas"
        subtitle="Planeje campanhas completas: estratégia, oferta, calendário, posts, Stories, Reels, WhatsApp, anúncio e métricas."
        actions={
          <>
            <Button variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setManualOpen(true)}>Campanha manual</Button>
            <Button variant="gold" className="uppercase" icon={<Wand2 className="h-4 w-4" />} onClick={() => setAiOpen(true)}>Criar campanha com IA</Button>
          </>
        }
      />
      {upcoming.length > 0 && (
        <Notice>
          Datas próximas: {upcoming.map((d) => `${d.name} (${formatDateBR(d.date).slice(0, 5)}, em ${d.daysLeft} dias)`).join(" · ")}
        </Notice>
      )}
      <Tabs value={filter} onChange={setFilter} options={[{ value: "todas", label: "Todas" }, { value: "ativa", label: "Ativas" }, { value: "rascunho", label: "Rascunhos" }, { value: "pausada", label: "Pausadas" }, { value: "encerrada", label: "Encerradas" }]} />
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading ? <Skeleton className="h-48" /> : list.length === 0 ? (
        <EmptyState icon={<Megaphone className="h-8 w-8" />} title="Nenhuma campanha" text="Crie sua primeira campanha com IA em menos de um minuto." action={<Button variant="gold" onClick={() => setAiOpen(true)}>Criar campanha com IA</Button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => {
            const h = campaignHealth(c, today);
            const roas = campaignRoas(c);
            return (
              <Link key={c.id} href={`/campanhas/${c.id}`} className="block rounded-2xl border border-blush-100 bg-white p-4 shadow-soft transition hover:-translate-y-0.5 hover:border-rose-light">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-serif text-lg leading-snug">{c.name}</p>
                  <Badge tone={STATUS_TONE[c.status]}>{c.status}</Badge>
                </div>
                <p className="mt-1 text-xs text-ink-muted">{CAMPAIGN_TYPES[c.type]} · {formatDateBR(c.startDate)} a {formatDateBR(c.endDate)}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <Stat label="Receita" value={brl(c.revenue)} />
                  <Stat label="Investido" value={brl(c.spend)} />
                  <Stat label="ROAS" value={roas === null ? "—" : `${roas.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}x`} />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {c.resultsSource === "simulado" && <SourceBadge source="simulado" />}
                  {c.plan && <Badge tone="rose">Plano {c.planEngine === "claude" ? "IA" : c.planEngine === "regras" ? "motor de regras" : "manual"}</Badge>}
                  {h.level === "atencao" && <Badge tone="red">{h.reason}</Badge>}
                  {h.level === "otima" && <Badge tone="green">{h.reason}</Badge>}
                </div>
              </Link>
            );
          })}
        </div>
      )}
      <AiCampaignModal open={aiOpen} onClose={() => setAiOpen(false)} />
      <ManualCampaignModal open={manualOpen} onClose={() => setManualOpen(false)} />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-blush-50 px-2 py-1.5">
      <p className="text-[10px] text-ink-muted">{label}</p>
      <p className="text-sm font-medium">{value}</p>
    </div>
  );
}

function suggestedType(today: string): CampaignType {
  const next = upcomingDates(today, 40)[0]?.name;
  if (next === "Natal") return "natal";
  if (next === "Dia das Mães") return "dia-das-maes";
  if (next === "Dia dos Namorados") return "dia-dos-namorados";
  if (next === "Black Friday") return "black-friday";
  return "novidades";
}

function AiCampaignModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const today = todayISO();
  const products = useCollection("products");
  const campaigns = useCollection("campaigns");
  const calendar = useCollection("calendar");
  const ai = useAi<CampaignResult>();
  const toast = useToast();
  const router = useRouter();
  const [type, setType] = useState<CampaignType>(suggestedType(today));
  const [productIds, setProductIds] = useState<string[]>([]);
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(addDays(today, 6));
  const [budget, setBudget] = useState("0");
  const [notes, setNotes] = useState("");
  const [addToCalendar, setAddToCalendar] = useState(true);
  const [saving, setSaving] = useState(false);

  const generate = () => ai.run({ action: "campaign", type, productIds, startDate: start, endDate: end < start ? start : end, budget: Number(budget.replace(",", ".")) || 0, notes: notes || undefined });

  const save = async () => {
    if (!ai.result) return;
    setSaving(true);
    try {
      const { name, plan } = ai.result.data;
      const created = (await campaigns.create({
        name, type, status: "rascunho", startDate: start, endDate: end < start ? start : end, productIds, budget: Number(budget.replace(",", ".")) || 0,
        plan, planEngine: ai.result.engine, resultsSource: "manual",
      })) as Campaign;
      if (addToCalendar && plan.calendar.length) {
        await calendar.create(
          plan.calendar.map((c, i) => ({
            date: resolvePlanDate(c.day, i, plan.calendar.length, start, end),
            time: "",
            kind: channelToKind(c.channel),
            title: `${name}: ${c.action}`.slice(0, 160),
            description: `Canal: ${c.channel}`,
            status: "planejado" as const,
            campaignId: created.id,
            productId: productIds[0] ?? null,
            origin: ai.result!.engine === "claude" ? ("ia" as const) : ("regras" as const),
          })),
        );
      }
      toast("Campanha salva");
      ai.setResult(null);
      onClose();
      router.push(`/campanhas/${created.id}`);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Criar campanha com IA" wide>
      {!ai.result ? (
        <div className="space-y-3">
          <Field label="Tipo de campanha">
            <Select value={type} onChange={(e) => setType(e.target.value as CampaignType)}>
              {Object.entries(CAMPAIGN_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <Field label="Produtos (opcional)" hint="Sem seleção, a IA escolhe os mais indicados para o tipo de campanha.">
            <div className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-blush-200 p-2">
              {products.items.length === 0 && <p className="text-xs text-ink-muted">Nenhum produto cadastrado.</p>}
              {products.items.map((p) => (
                <label key={p.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="accent-rose-gold" checked={productIds.includes(p.id)} onChange={(e) => setProductIds(e.target.checked ? [...productIds, p.id] : productIds.filter((x) => x !== p.id))} />
                  {p.name} <span className="text-xs text-ink-muted">{brl(p.price)} · estoque {p.stock}</span>
                </label>
              ))}
            </div>
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Início"><Input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
            <Field label="Fim"><Input type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} /></Field>
            <Field label="Verba para anúncios (R$)"><Input inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value.replace(/[^\d.,]/g, ""))} /></Field>
          </div>
          <Field label="Observações (opcional)"><Textarea value={notes} maxLength={600} onChange={(e) => setNotes(e.target.value)} placeholder="Ex.: queremos focar em presentes até R$ 100" /></Field>
          {ai.error && <ErrorBox message={ai.error} />}
          <div className="flex justify-end">
            <Button variant="gold" loading={ai.loading} icon={<Wand2 className="h-4 w-4" />} onClick={generate}>Gerar campanha</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-serif text-xl">{ai.result.data.name}</h4>
            <EngineBadge engine={ai.result.engine} />
          </div>
          {ai.result.warning && <Notice tone="warn">{ai.result.warning}</Notice>}
          <CampaignPlanView plan={ai.result.data.plan} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-rose-gold" checked={addToCalendar} onChange={(e) => setAddToCalendar(e.target.checked)} /> Adicionar as ações ao calendário de marketing</label>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => ai.setResult(null)}>Ajustar e gerar de novo</Button>
            <Button loading={saving} onClick={save}>Salvar campanha</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function ManualCampaignModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const today = todayISO();
  const { create } = useCollection("campaigns");
  const toast = useToast();
  const [f, setF] = useState({ name: "", type: "novidades" as CampaignType, startDate: today, endDate: addDays(today, 6), budget: "0" });
  return (
    <Modal open={open} onClose={onClose} title="Nova campanha manual">
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        try {
          await create({ ...f, budget: Number(f.budget.replace(",", ".")) || 0, status: "rascunho" });
          toast("Campanha criada");
          onClose();
        } catch (err) { toast((err as Error).message, "error"); }
      }}>
        <Field label="Nome"><Input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Tipo"><Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as CampaignType })}>{Object.entries(CAMPAIGN_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Início"><Input type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} /></Field>
          <Field label="Fim"><Input type="date" min={f.startDate} value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} /></Field>
          <Field label="Verba (R$)"><Input inputMode="decimal" value={f.budget} onChange={(e) => setF({ ...f, budget: e.target.value.replace(/[^\d.,]/g, "") })} /></Field>
        </div>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button><Button type="submit">Criar</Button></div>
      </form>
    </Modal>
  );
}
