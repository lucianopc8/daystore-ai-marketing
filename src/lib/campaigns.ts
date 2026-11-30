import type { CampaignPlan, CampaignType } from "@/lib/schemas";
import { addDays, diffDays } from "@/lib/metrics";

export const CAMPAIGN_TYPES: Record<CampaignType, string> = {
  liquidacao: "Liquidação",
  novidades: "Novidades",
  "black-friday": "Black Friday",
  natal: "Natal",
  "dia-das-maes": "Dia das Mães",
  "dia-dos-namorados": "Dia dos Namorados",
  "aniversario-loja": "Aniversário da loja",
  "queima-estoque": "Queima de estoque",
  relampago: "Promoção relâmpago",
  "compre-ganhe": "Compre e ganhe",
  "cliente-vip": "Cliente VIP",
  "indique-amiga": "Indique uma amiga",
  "lancamento-colecao": "Lançamento de coleção",
};

/** Converte o "dia" do calendário da campanha (ex.: "03/12", "Dia 2", "2026-12-03") em data ISO dentro do período. */
export function resolvePlanDate(day: string, index: number, total: number, start: string, end: string): string {
  const iso = day.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const br = day.match(/(\d{1,2})\/(\d{1,2})/);
  if (br) {
    const year = Number(start.slice(0, 4));
    let d = `${year}-${br[2].padStart(2, "0")}-${br[1].padStart(2, "0")}`;
    if (d < start) d = `${year + 1}${d.slice(4)}`;
    return d;
  }
  const n = day.match(/dia\s*(\d+)/i);
  if (n) return addDays(start, Math.max(0, Number(n[1]) - 1));
  const span = Math.max(0, diffDays(end, start));
  return addDays(start, total <= 1 ? 0 : Math.round((index * span) / (total - 1)));
}

export function planToText(name: string, p: CampaignPlan) {
  return [
    `CAMPANHA: ${name}`,
    `Objetivo: ${p.objective}`,
    `Estratégia: ${p.strategy}`,
    `Público-alvo: ${p.audience}`,
    `Produto: ${p.product}`,
    `Oferta: ${p.offer}`,
    `Duração: ${p.duration}`,
    "",
    "CALENDÁRIO",
    ...p.calendar.map((c) => `- ${c.day} · ${c.channel}: ${c.action}`),
    "",
    "POST PARA INSTAGRAM",
    p.instagramPost,
    "",
    "STORIES",
    ...p.stories.map((s, i) => `${i + 1}. ${s}`),
    "",
    "REELS",
    p.reels,
    "",
    "WHATSAPP",
    p.whatsappMessage,
    "",
    "ANÚNCIO",
    p.adSuggestion,
    "",
    `CTA: ${p.cta}`,
    "",
    "MÉTRICAS DE SUCESSO",
    ...p.successMetrics.map((m) => `- ${m}`),
  ].join("\n");
}

export function channelToKind(channel: string): "post" | "story" | "reels" | "whatsapp" | "anuncio" | "campanha" {
  const c = channel.toLowerCase();
  if (c.includes("whats")) return "whatsapp";
  if (c.includes("reels")) return "reels";
  if (c.includes("stor")) return "story";
  if (c.includes("anún") || c.includes("anun") || c.includes("ads")) return "anuncio";
  if (c.includes("feed") || c.includes("post")) return "post";
  return "campanha";
}
