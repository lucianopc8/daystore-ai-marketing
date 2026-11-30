import "server-only";
import type { z } from "zod";
import { features } from "@/lib/env";
import { logger } from "@/lib/logger";
import { getRepository } from "@/lib/db";
import { todayISO, formatDateBR } from "@/lib/metrics";
import { buildContext, contextForPrompt, type BusinessContext } from "./context";
import * as rules from "./rules";
import { generateWithClaude } from "./claude";
import {
  Advice, ADVICE_TOPICS, CalendarPlan, CampaignResult, CaptionSet, DailyBrief, FeedPost, ReelsScript, StoreReport, StorySequence, WhatsAppMessages,
  FEED_TYPES, REELS_TYPES, WA_PURPOSES, WA_STYLES,
  type AiRequest, type AiResponse,
} from "./schemas";

export async function loadContext(): Promise<BusinessContext> {
  const repo = getRepository();
  const [settings, products, campaigns, calendar, metrics, contacts, tasks] = await Promise.all([
    repo.getSettings(),
    repo.list("products"),
    repo.list("campaigns"),
    repo.list("calendar"),
    repo.list("metrics"),
    repo.list("contacts"),
    repo.list("tasks"),
  ]);
  return buildContext({ today: todayISO(), settings, products, campaigns, calendar, metrics, contacts, tasks });
}

type Job = { schema: z.ZodType; task: string; fallback: () => unknown };

function productLine(ctx: BusinessContext, r: { productId?: string; productName?: string; details?: string }) {
  const p = r.productId ? ctx.products.find((x) => x.id === r.productId) : null;
  if (p) return `Produto: ${p.name} (${p.category}, R$ ${p.price}, estoque ${p.stock}). ${r.details ?? p.description}`;
  if (r.productName) return `Produto: ${r.productName}. ${r.details ?? ""}`;
  return "Produto: escolha o melhor produto do catálogo para este objetivo e explique a escolha.";
}

function buildJob(ctx: BusinessContext, req: AiRequest): Job {
  switch (req.action) {
    case "daily-brief":
      return {
        schema: DailyBrief,
        task: `Monte o briefing de HOJE (${formatDateBR(ctx.today)}): o que postar, qual produto divulgar, qual sequência de Stories fazer, qual campanha precisa de atenção (null se nenhuma), qual mensagem de WhatsApp enviar e para qual segmento, qual anúncio vale testar (com orçamento sugerido) e a prioridade do dia. Liste de 4 a 6 tarefas ordenadas pelo potencial de gerar vendas.`,
        fallback: () => rules.dailyBrief(ctx),
      };
    case "analyze-store":
      return {
        schema: StoreReport,
        task: "Analise a loja e gere o relatório de marketing: 1) diagnóstico atual, 2) problemas encontrados, 3) oportunidades, 4) produtos que deveriam ser divulgados (com motivo), 5) estratégia recomendada, 6) plano de ação para hoje, 7) plano para os próximos 7 dias (um item por dia, com o dia da semana e a data).",
        fallback: () => rules.analyzeStore(ctx),
      };
    case "advice":
      return {
        schema: Advice,
        task: `Responda como gerente de marketing da loja: "${ADVICE_TOPICS[req.topic]}". Dê uma resposta direta, de 3 a 6 ações práticas em ordem e explique por que deve funcionar usando os dados da loja.`,
        fallback: () => rules.advice(ctx, req.topic),
      };
    case "instagram-feed":
      return {
        schema: FeedPost,
        task: `Crie um "${FEED_TYPES[req.type]}" para o feed do Instagram. ${productLine(ctx, req)} Entregue gancho, sugestão visual, legenda persuasiva com emojis (sem as hashtags), CTA, de 8 a 14 hashtags relevantes e o melhor horário para postar.`,
        fallback: () => rules.instagramFeed(ctx, req),
      };
    case "instagram-stories":
      return {
        schema: StorySequence,
        task: `Crie uma sequência estratégica de 5 Stories: 1 criar curiosidade, 2 apresentar o produto, 3 mostrar benefício, 4 prova social, 5 CTA para WhatsApp. ${productLine(ctx, req)} ${req.goal ? `Objetivo: ${req.goal}.` : ""}`,
        fallback: () => rules.instagramStories(ctx, req),
      };
    case "instagram-reels":
      return {
        schema: ReelsScript,
        task: `Crie um roteiro de "${REELS_TYPES[req.type]}" com gancho inicial, cenas (cena, texto na tela, narração, segundos), produto, estilo sonoro sugerido, CTA final, legenda e hashtags. Duração total entre 12 e 30 segundos. ${productLine(ctx, req)}`,
        fallback: () => rules.instagramReels(ctx, req),
      };
    case "instagram-caption":
      return {
        schema: CaptionSet,
        task: `Crie 4 opções de legenda (estilos diferentes) com texto persuasivo, emojis, CTA e linguagem natural, mais hashtags relevantes. ${productLine(ctx, req)} ${req.goal ? `Objetivo: ${req.goal}.` : ""}`,
        fallback: () => rules.instagramCaption(ctx, req),
      };
    case "whatsapp":
      return {
        schema: WhatsAppMessages,
        task: `Crie 3 variações de mensagem de WhatsApp para "${WA_PURPOSES[req.purpose]}" no estilo "${WA_STYLES[req.style]}"${req.segment ? ` para o segmento "${req.segment}"` : ""}. ${productLine(ctx, req)} Use [nome]. Toda mensagem termina com a opção de parar de receber. Inclua de 3 a 4 dicas práticas de envio.`,
        fallback: () => rules.whatsappMessages(ctx, req),
      };
    case "campaign": {
      const prods = ctx.products.filter((p) => req.productIds.includes(p.id)).map((p) => p.name);
      return {
        schema: CampaignResult,
        task: `Crie uma campanha do tipo "${req.type}" de ${req.startDate} a ${req.endDate}, orçamento de anúncios R$ ${req.budget}. Produtos: ${prods.length ? prods.join(", ") : "escolha os melhores do catálogo"}. ${req.notes ? `Observações: ${req.notes}.` : ""} Entregue: nome, objetivo, estratégia, público-alvo, produto, oferta, duração, calendário (dia a dia, até 10 itens, com canal), post para Instagram, 5 Stories, roteiro de Reels, mensagem de WhatsApp (com opt-out), sugestão de anúncio, CTA e métricas de sucesso.`,
        fallback: () => rules.campaign(ctx, req),
      };
    }
    case "calendar":
      return {
        schema: CalendarPlan,
        task: `Monte o calendário de marketing de ${req.days} dias a partir de ${req.startDate}. Use a lógica semanal: segunda desejo + produto da semana; terça Reels de novidades; quarta prova social; quinta campanha promocional; sexta oferta para o fim de semana; sábado Stories com chamadas para a loja; domingo relacionamento e antecipação. Inclua datas comemorativas do período. De 2 a 3 itens por dia (tipos: post, story, reels, campanha, promocao, anuncio, whatsapp), com horário HH:MM e descrição prática.`,
        fallback: () => rules.calendarPlan(ctx, req),
      };
  }
}

export async function runAi(req: AiRequest): Promise<AiResponse> {
  const ctx = await loadContext();
  const job = buildJob(ctx, req);
  const generatedAt = new Date().toISOString();
  if (!features.ai) {
    return { engine: "regras", data: job.fallback(), generatedAt };
  }
  try {
    const data = await generateWithClaude(job.schema, job.task, contextForPrompt(ctx));
    return { engine: "claude", data, generatedAt };
  } catch (error) {
    logger.error("ai.claude.failed", { action: req.action, error });
    return {
      engine: "regras",
      data: job.fallback(),
      generatedAt,
      warning: "A IA não respondeu agora. Mostramos o resultado do motor de regras interno.",
    };
  }
}
