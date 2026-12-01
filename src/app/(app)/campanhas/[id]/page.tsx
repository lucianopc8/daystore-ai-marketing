"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Copy, Trash2, Wand2 } from "lucide-react";
import { useAi, useCollection } from "@/lib/client/api";
import { brl, campaignHealth, campaignRoas, diffDays, formatDateBR, todayISO } from "@/lib/metrics";
import { CAMPAIGN_TYPES, planToText } from "@/lib/campaigns";
import { adDecision } from "@/lib/ads";
import type { Campaign } from "@/lib/schemas";
import type { CampaignResult } from "@/lib/ai/schemas";
import { CampaignPlanView } from "@/components/campaign-plan";
import { Badge, Button, Card, CopyButton, EmptyState, EngineBadge, ErrorBox, Field, Input, Notice, Select, Skeleton, SourceBadge, useToast } from "@/components/ui";

export default function CampaignDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { items, loading, update, remove } = useCollection("campaigns");
  const calendar = useCollection("calendar");
  const c = items.find((x) => x.id === id);
  const toast = useToast();
  const router = useRouter();
  const ai = useAi<CampaignResult>();
  const [res, setRes] = useState({ revenue: "", spend: "", leads: "", sales: "", reach: "" });

  useEffect(() => {
    if (c) setRes({ revenue: String(c.revenue), spend: String(c.spend), leads: String(c.leads), sales: String(c.sales), reach: String(c.reach) });
  }, [c?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <Skeleton className="h-96" />;
  if (!c) return <EmptyState title="Campanha não encontrada" action={<Link href="/campanhas"><Button>Voltar</Button></Link>} />;

  const h = campaignHealth(c, todayISO());
  const roas = campaignRoas(c);
  const linked = calendar.items.filter((i) => i.campaignId === c.id).sort((a, b) => a.date.localeCompare(b.date));

  const saveResults = async () => {
    const n = (v: string) => Number(v.replace(",", ".")) || 0;
    try {
      await update(c.id, { revenue: n(res.revenue), spend: n(res.spend), leads: n(res.leads), sales: n(res.sales), reach: n(res.reach), resultsSource: c.resultsSource === "simulado" ? "simulado" : "manual" });
      toast("Resultados atualizados");
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  const generatePlan = async () => {
    const r = await ai.run({ action: "campaign", type: c.type, productIds: c.productIds, startDate: c.startDate, endDate: c.endDate, budget: c.budget });
    if (r) {
      await update(c.id, { plan: r.data.plan, planEngine: r.engine } as Partial<Campaign>);
      toast("Plano gerado e salvo");
    }
  };

  return (
    <div className="space-y-6">
      <Link href="/campanhas" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Campanhas</Link>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl">{c.name}</h1>
          <p className="mt-1 text-sm text-ink-muted">{CAMPAIGN_TYPES[c.type]} · {formatDateBR(c.startDate)} a {formatDateBR(c.endDate)} · verba {brl(c.budget)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={c.status} onChange={(e) => update(c.id, { status: e.target.value as Campaign["status"] }).catch((err) => toast(err.message, "error"))} className="!w-auto">
            <option value="rascunho">Rascunho</option>
            <option value="ativa">Ativa</option>
            <option value="pausada">Pausada</option>
            <option value="encerrada">Encerrada</option>
          </Select>
          <Button variant="danger" icon={<Trash2 className="h-4 w-4" />} onClick={async () => {
            if (!confirm("Excluir esta campanha?")) return;
            try { await remove(c.id); router.push("/campanhas"); } catch (e) { toast((e as Error).message, "error"); }
          }}>Excluir</Button>
        </div>
      </div>

      {h.level !== "sem-dados" && <Notice tone={h.level === "atencao" ? "warn" : "info"}>{h.reason}</Notice>}

      <Card title="Resultados" subtitle="Registre manualmente até a integração com a Meta ser conectada" action={<SourceBadge source={c.resultsSource} />}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {([["revenue", "Receita (R$)"], ["spend", "Investido (R$)"], ["sales", "Vendas"], ["leads", "Leads"], ["reach", "Alcance"]] as const).map(([k, label]) => (
            <Field key={k} label={label}><Input inputMode="decimal" value={res[k]} onChange={(e) => setRes({ ...res, [k]: e.target.value.replace(/[^\d.,]/g, "") })} /></Field>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-ink-muted">ROAS: <strong className="text-ink">{roas === null ? "—" : `${roas.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}x`}</strong>{c.sales > 0 && c.spend > 0 && <> · custo por venda: <strong className="text-ink">{brl(c.spend / c.sales)}</strong></>}</p>
          <Button onClick={saveResults}>Salvar resultados</Button>
        </div>
        {c.spend > 0 && (() => {
          const d = adDecision({ spend: c.spend, revenue: c.revenue, conversations: c.leads, days: Math.max(0, diffDays(todayISO(), c.startDate)) + 1 });
          const label = { continuar: "Continuar campanha", pausar: "Pausar", "ajustar-publico": "Ajustar público", "trocar-criativo": "Trocar criativo", "aumentar-orcamento": "Aumentar orçamento gradualmente", "testar-nova": "Testar nova campanha" }[d.decision];
          return <p className="mt-3 rounded-xl bg-blush-50 px-3 py-2 text-sm"><strong>Sugestão: {label}.</strong> {d.reason}</p>;
        })()}
      </Card>

      <Card
        title="Plano da campanha"
        action={c.plan ? (
          <div className="flex items-center gap-2">
            <EngineBadge engine={c.planEngine === "claude" ? "claude" : "regras"} />
            <CopyButton text={planToText(c.name, c.plan)} label="Copiar plano" />
          </div>
        ) : undefined}
      >
        {ai.error && <ErrorBox message={ai.error} />}
        {c.plan ? <CampaignPlanView plan={c.plan} /> : (
          <EmptyState title="Esta campanha ainda não tem plano" action={<Button variant="gold" loading={ai.loading} icon={<Wand2 className="h-4 w-4" />} onClick={generatePlan}>Gerar plano com IA</Button>} />
        )}
      </Card>

      <Card title="Ações no calendário" subtitle={`${linked.length} item(ns) vinculados`}>
        {linked.length === 0 ? <p className="text-sm text-ink-muted">Nenhuma ação desta campanha no calendário.</p> : (
          <ul className="divide-y divide-blush-100 text-sm">
            {linked.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>{formatDateBR(i.date)} · {i.title}</span>
                <Badge>{i.status}</Badge>
              </li>
            ))}
          </ul>
        )}
        <Link href="/calendario" className="mt-3 inline-flex items-center gap-1 text-xs text-rose-deep hover:underline"><Copy className="h-3 w-3" /> Abrir calendário</Link>
      </Card>
    </div>
  );
}

