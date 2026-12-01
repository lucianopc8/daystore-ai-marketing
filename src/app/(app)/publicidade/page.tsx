"use client";
import { useState } from "react";
import { Calculator } from "lucide-react";
import { DEFAULT_ASSUMPTIONS, simulate, type Assumptions, type Scenario } from "@/lib/ads";
import { brl, num } from "@/lib/metrics";
import { ComingSoon } from "@/components/coming-soon";
import { Badge, Card, Field, Input, Notice } from "@/components/ui";

const LABEL: Record<Scenario, string> = { conservador: "Cenário conservador", esperado: "Cenário esperado", otimista: "Cenário otimista" };
const parse = (v: string) => Number(v.replace(",", ".")) || 0;

export default function AdsPage() {
  const [daily, setDaily] = useState("20");
  const [days, setDays] = useState("7");
  const [ticket, setTicket] = useState("89,90");
  const [a, setA] = useState<Assumptions>(DEFAULT_ASSUMPTIONS);
  const r = simulate(parse(daily), parse(days), parse(ticket), a);

  return (
    <div className="space-y-8">
      <Card title={<span className="flex items-center gap-2"><Calculator className="h-4 w-4 text-rose-gold" /> Simulador de orçamento</span>} subtitle="Disponível já: estime o investimento e os resultados possíveis de um anúncio no Instagram/Facebook">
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

      <ComingSoon
        phase={3}
        title="Gestor de Publicidade e Tráfego Pago"
        description="Planejamento de campanhas Meta Ads para Instagram, Facebook, Stories, Reels, WhatsApp, alcance local, vendas, tráfego e reconhecimento de marca."
        features={["Objetivo, público, região, idade e interesses recomendados", "Criativo, texto, título, CTA", "Orçamento diário, duração e estratégia de teste", "Integração oficial com a Meta Marketing API", "Análise de resultados: continuar, pausar, ajustar público, trocar criativo, aumentar orçamento ou testar nova campanha"]}
        available={[{ href: "/campanhas", label: "Sugestão de anúncio dentro de cada campanha" }, { href: "/", label: "Anúncio do dia no briefing" }]}
      />
    </div>
  );
}
