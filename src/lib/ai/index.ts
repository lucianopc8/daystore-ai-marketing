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
  AdPlanResult, AD_OBJECTIVES, AD_PLACEMENTS, Advice, ADVICE_TOPICS, CrmPlan, REPORT_PERIODS, SmartReport, StudioPack, CalendarPlan, CampaignResult, CaptionSet, DailyBrief, FeedPost, ReelsScript, StoreReport, StorySequence, WhatsAppMessages,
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

type Job = { schema: z.ZodType; task: string; fallback: () => unknown; image?: string; extra?: Record<string, unknown> };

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
        task: `Crie uma campanha do tipo "${req.type}" de ${req.startDate} a ${req.endDate}, orçamento de anúncios R$ ${req.budget}. Produtos: ${req.productName ? `${req.productName}${req.productDetails ? ` (${req.productDetails})` : ""}` : prods.length ? prods.join(", ") : "escolha os melhores do catálogo"}. ${req.notes ? `Observações: ${req.notes}.` : ""} Entregue: nome, objetivo, estratégia, público-alvo, produto, oferta, duração, calendário (dia a dia, até 10 itens, com canal), post para Instagram, 5 Stories, roteiro de Reels, mensagem de WhatsApp (com opt-out), sugestão de anúncio, CTA e métricas de sucesso.`,
        fallback: () => rules.campaign(ctx, req),
      };
    }
    case "ad-plan":
      return {
        schema: AdPlanResult,
        task: `GESTOR DE TRÁFEGO (Meta Ads). Planeje um anúncio com objetivo "${AD_OBJECTIVES[req.objective]}" para os posicionamentos ${req.placements.map((p) => AD_PLACEMENTS[p]).join(", ")}. ${productLine(ctx, req)} ${req.dailyBudget ? `Orçamento: R$ ${req.dailyBudget} por dia.` : "Sugira o orçamento diário."} ${req.days ? `Duração: ${req.days} dias.` : "Sugira a duração."} ${req.notes ? `Observações: ${req.notes}.` : ""} Entregue nome do anúncio e: objetivo no Gerenciador (e por quê), público, região (perto da loja), idade, interesses, criativo, texto principal, título, CTA, orçamento diário (número), duração em dias (número), estratégia de teste e a métrica de sucesso. Nada de promessas de resultado.`,
        fallback: () => rules.adPlan(ctx, req),
      };
    case "studio":
      return {
        schema: StudioPack,
        task: `ESTÚDIO CRIATIVO. Produto: ${req.productName}${req.price ? ` (R$ ${req.price})` : ""}. Descrição: ${req.description || "não informada"}. Público: ${req.audience || "o público da loja"}. Objetivo: ${req.objective || "vender mais"}. ${req.image ? "A foto do produto está anexada: descreva o que ela mostra em photoNotes, use os detalhes reais da peça nos textos e sugira como melhorar a foto." : "Não há foto: deixe photoNotes vazio."} Gere ideia de campanha, texto promocional, legenda, 5 Stories, roteiro de Reels, criativo de anúncio, texto para WhatsApp (com [nome] e opção de sair), composição visual, prompt de imagem em inglês e sugestão de vídeo publicitário.`,
        fallback: () => rules.studio(ctx, req),
        image: req.image,
      };
    case "report":
      return {
        schema: SmartReport,
        task: `Escreva o ${REPORT_PERIODS[req.period]} de marketing (período terminando hoje, ${formatDateBR(ctx.today)}). Use os dados em "relatorio_dados". Linguagem simples, sem termos técnicos. Seções: o que funcionou, o que não funcionou, oportunidades e de 3 a 5 ações principais.`,
        fallback: () => rules.smartReport(ctx, req.period),
        extra: { relatorio_dados: rules.smartReport(ctx, req.period), conteudos_publicados: ctx.raw.calendar.filter((c) => c.status === "publicado" || c.status === "analisado").slice(-40).map((c) => ({ data: c.date, tipo: c.kind, titulo: c.title, visualizacoes: c.resultViews ?? 0, interacoes: c.resultEngagement ?? 0, vendas: c.resultSales ?? 0 })) },
      };
    case "crm-plan":
      return {
        schema: CrmPlan,
        task: "Para cada grupo do CRM (Lead novo, Interessado, Cliente, Cliente VIP, Cliente inativo), diga quantos contatos há, a próxima ação recomendada e uma mensagem de WhatsApp pronta (com [nome] e opção de sair).",
        fallback: () => rules.crmPlan(ctx),
        extra: { contatos_por_estagio: rules.crmPlan(ctx).groups.map((g) => ({ estagio: g.stage, quantidade: g.count })) },
      };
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
    const data = await generateWithClaude(job.schema, job.task, { ...contextForPrompt(ctx), ...(job.extra ?? {}) }, job.image);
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
