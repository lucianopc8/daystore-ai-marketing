"use client";
import type { CampaignPlan } from "@/lib/schemas";
import { Badge, CopyButton } from "./ui";

function Block({ title, text, copy = true }: { title: string; text: string; copy?: boolean }) {
  return (
    <div className="rounded-xl border border-blush-100 p-3">
      <div className="mb-1 flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">{title}</p>
        {copy && <CopyButton text={text} />}
      </div>
      <p className="prose-pre text-sm text-ink-soft">{text}</p>
    </div>
  );
}

export function CampaignPlanView({ plan }: { plan: CampaignPlan }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Block title="Objetivo" text={plan.objective} copy={false} />
        <Block title="Oferta" text={plan.offer} copy={false} />
        <Block title="Público-alvo" text={plan.audience} copy={false} />
        <Block title="Produto" text={plan.product} copy={false} />
        <Block title="Duração" text={plan.duration} copy={false} />
        <Block title="CTA" text={plan.cta} />
      </div>
      <Block title="Estratégia" text={plan.strategy} copy={false} />
      <div className="rounded-xl border border-blush-100 p-3">
        <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-ink-muted">Calendário da campanha</p>
        <ul className="space-y-1.5 text-sm">
          {plan.calendar.map((c, i) => (
            <li key={i} className="flex flex-wrap items-start gap-2">
              <Badge tone="dark">{c.day}</Badge>
              <Badge tone="rose">{c.channel}</Badge>
              <span className="text-ink-soft">{c.action}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Block title="Post para Instagram" text={plan.instagramPost} />
        <Block title="Roteiro de Reels" text={plan.reels} />
        <Block title="Stories" text={plan.stories.map((s, i) => `${i + 1}. ${s}`).join("\n")} />
        <Block title="Mensagem para WhatsApp" text={plan.whatsappMessage} />
      </div>
      <Block title="Sugestão de anúncio" text={plan.adSuggestion} />
      <div className="rounded-xl border border-blush-100 p-3">
        <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-ink-muted">Métricas de sucesso</p>
        <ul className="list-disc space-y-1 pl-5 text-sm text-ink-soft">{plan.successMetrics.map((m, i) => <li key={i}>{m}</li>)}</ul>
      </div>
    </div>
  );
}
