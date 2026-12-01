import { z } from "zod";
import { AdObjective, AdPlacement, AdPlan, CampaignPlan, CampaignType, CalendarKind, ContactSegment } from "@/lib/schemas";

/** Formatos de saída da IA. Os mesmos esquemas valem para o Claude (saída estruturada) e para o motor de regras. */

export const DailyBrief = z.object({
  headline: z.string().describe("Frase curta respondendo: o que fazer hoje para vender mais"),
  priority: z.string().describe("A prioridade número 1 do dia, objetiva"),
  post: z.object({ format: z.string(), title: z.string(), description: z.string() }),
  product: z.object({ name: z.string(), reason: z.string() }),
  story: z.object({ idea: z.string(), steps: z.array(z.string()) }),
  campaignAttention: z.object({ name: z.string(), issue: z.string(), action: z.string() }).nullable(),
  whatsapp: z.object({ segment: z.string(), message: z.string() }),
  adTest: z.object({ idea: z.string(), budget: z.string() }),
  tasks: z.array(z.object({ title: z.string(), priority: z.enum(["alta", "media", "baixa"]) })),
});
export type DailyBrief = z.infer<typeof DailyBrief>;

export const StoreReport = z.object({
  diagnosis: z.string(),
  problems: z.array(z.string()),
  opportunities: z.array(z.string()),
  productsToPromote: z.array(z.object({ name: z.string(), reason: z.string() })),
  strategy: z.string(),
  todayPlan: z.array(z.string()),
  weekPlan: z.array(z.object({ day: z.string(), actions: z.array(z.string()) })),
});
export type StoreReport = z.infer<typeof StoreReport>;

export const FeedPost = z.object({
  title: z.string(),
  hook: z.string().describe("Primeira linha / título da arte"),
  visual: z.string().describe("Sugestão de foto/arte e composição"),
  caption: z.string().describe("Legenda completa com emojis, sem hashtags"),
  cta: z.string(),
  hashtags: z.array(z.string()),
  bestTime: z.string(),
});
export type FeedPost = z.infer<typeof FeedPost>;

export const StorySequence = z.object({
  title: z.string(),
  stories: z.array(
    z.object({ goal: z.string(), visual: z.string(), text: z.string(), interaction: z.string().describe("Enquete, caixinha, link, contagem regressiva ou nenhuma") }),
  ),
  bestTime: z.string(),
});
export type StorySequence = z.infer<typeof StorySequence>;

export const ReelsScript = z.object({
  title: z.string(),
  hook: z.string().describe("Gancho dos 3 primeiros segundos"),
  scenes: z.array(z.object({ scene: z.string(), screenText: z.string(), narration: z.string(), seconds: z.number() })),
  product: z.string(),
  audio: z.string().describe("Música ou estilo sonoro sugerido (descrever o estilo, sem citar faixa protegida)"),
  cta: z.string(),
  caption: z.string(),
  hashtags: z.array(z.string()),
});
export type ReelsScript = z.infer<typeof ReelsScript>;

export const CaptionSet = z.object({
  title: z.string(),
  options: z.array(z.object({ style: z.string(), caption: z.string() })),
  hashtags: z.array(z.string()),
  cta: z.string(),
});
export type CaptionSet = z.infer<typeof CaptionSet>;

export const WhatsAppMessages = z.object({
  title: z.string(),
  variants: z.array(z.object({ label: z.string(), message: z.string() })),
  tips: z.array(z.string()),
});
export type WhatsAppMessages = z.infer<typeof WhatsAppMessages>;

export const CampaignResult = z.object({ name: z.string(), plan: CampaignPlan });
export type CampaignResult = z.infer<typeof CampaignResult>;

export const CalendarPlan = z.object({
  items: z.array(
    z.object({
      date: z.string().describe("AAAA-MM-DD"),
      time: z.string().describe("HH:MM"),
      kind: CalendarKind,
      title: z.string(),
      description: z.string(),
    }),
  ),
});
export type CalendarPlan = z.infer<typeof CalendarPlan>;

export const Advice = z.object({
  title: z.string(),
  summary: z.string().describe("Resposta direta em 1 a 3 frases"),
  actions: z.array(z.string()).describe("3 a 6 ações práticas, em ordem"),
  why: z.string().describe("Por que isso deve funcionar, com base nos dados da loja"),
});
export type Advice = z.infer<typeof Advice>;

export const ADVICE_TOPICS = {
  "postar-hoje": "O que postar hoje",
  "produto-divulgar": "Qual produto divulgar",
  "campanha-criar": "Qual campanha criar",
  promocao: "Qual promoção realizar",
  publico: "Qual público atingir",
  horario: "Qual horário testar",
  "aumentar-vendas": "Como aumentar as vendas",
  "novos-clientes": "Como atrair novos clientes",
  "recuperar-clientes": "Como recuperar clientes que não compram há algum tempo",
  "movimento-loja": "Como aumentar o movimento da loja",
  "vender-whatsapp": "Como vender mais pelo WhatsApp",
  "melhorar-instagram": "Como melhorar o Instagram",
} as const;
export type AdviceTopic = keyof typeof ADVICE_TOPICS;

export const StudioPack = z.object({
  title: z.string(),
  campaignIdea: z.string(),
  promoText: z.string().describe("Texto promocional curto para arte ou vitrine"),
  caption: z.string().describe("Legenda completa para o feed com emojis e CTA"),
  hashtags: z.array(z.string()),
  stories: z.array(z.string()).describe("Sequência de 5 Stories"),
  reels: z.object({ hook: z.string(), scenes: z.array(z.string()), audio: z.string(), cta: z.string() }),
  ad: z.object({ format: z.string(), headline: z.string(), primaryText: z.string(), cta: z.string(), audience: z.string() }),
  whatsapp: z.string().describe("Mensagem com [nome] e opção de sair"),
  visualComposition: z.string().describe("Como montar a foto/arte: fundo, luz, objetos, enquadramento"),
  imagePrompt: z.string().describe("Prompt detalhado (em inglês) para gerar uma imagem publicitária do produto"),
  videoSuggestion: z.string().describe("Ideia de vídeo publicitário de 15 a 30 segundos"),
  photoNotes: z.string().describe("O que a foto enviada mostra e como melhorá-la; vazio se não houver foto"),
});
export type StudioPack = z.infer<typeof StudioPack>;

export const SmartReport = z.object({
  title: z.string(),
  summary: z.string().describe("Resumo em linguagem simples, sem termos técnicos"),
  worked: z.array(z.string()).describe("O que funcionou: conteúdos, produtos e campanhas"),
  notWorked: z.array(z.string()).describe("O que não funcionou"),
  opportunities: z.array(z.string()),
  actions: z.array(z.string()).describe("3 a 5 ações principais, em ordem de prioridade"),
});
export type SmartReport = z.infer<typeof SmartReport>;

export const CrmPlan = z.object({
  groups: z.array(z.object({ stage: z.string(), count: z.number(), action: z.string(), message: z.string().describe("Mensagem de WhatsApp com [nome] e opção de sair") })),
});
export type CrmPlan = z.infer<typeof CrmPlan>;

export const AdPlanResult = z.object({ name: z.string(), plan: AdPlan });
export type AdPlanResult = z.infer<typeof AdPlanResult>;

export const AD_OBJECTIVES: Record<AdObjective, string> = {
  vendas: "Vendas",
  "mensagens-whatsapp": "Conversas no WhatsApp",
  trafego: "Tráfego (perfil ou site)",
  "alcance-local": "Alcance local (perto da loja)",
  reconhecimento: "Reconhecimento de marca",
  engajamento: "Engajamento",
};
export const AD_PLACEMENTS: Record<AdPlacement, string> = {
  "instagram-feed": "Feed do Instagram",
  stories: "Stories",
  reels: "Reels",
  facebook: "Facebook",
  whatsapp: "Clique para WhatsApp",
};

export const REPORT_PERIODS = { diario: "Relatório diário", semanal: "Relatório semanal", mensal: "Relatório mensal" } as const;
export type ReportPeriod = keyof typeof REPORT_PERIODS;

/* ---------------- Entradas ---------------- */

export const FEED_TYPES = {
  produto: "Post de produto",
  promocional: "Post promocional",
  novidades: "Post de novidades",
  institucional: "Post institucional",
  "prova-social": "Post de prova social",
  desejo: "Post de desejo",
  vendas: "Post de vendas",
  curiosidade: "Post de curiosidade",
  relacionamento: "Post de relacionamento",
} as const;
export const REELS_TYPES = {
  vendas: "Reels de vendas",
  viral: "Reels virais",
  novidades: "Reels de novidades",
  bastidores: "Reels de bastidores",
  tendencias: "Reels de tendências",
  produtos: "Reels de produtos",
  ofertas: "Reels de ofertas",
} as const;
export const WA_PURPOSES = {
  novidades: "Divulgação de novidades",
  promocao: "Promoções",
  vip: "Clientes VIP",
  inativos: "Clientes inativos",
  recuperacao: "Recuperação de vendas",
  "nao-comprou": "Perguntou e não comprou",
  lancamento: "Lançamentos",
  "oferta-dia": "Oferta do dia",
  "ultimas-unidades": "Últimas unidades",
  "data-comemorativa": "Datas comemorativas",
  "convite-loja": "Convite para visitar a loja",
} as const;
export const WA_STYLES = {
  elegante: "Elegante",
  persuasivo: "Persuasivo",
  urgente: "Urgente",
  amigavel: "Amigável",
  exclusivo: "Exclusivo",
  vip: "VIP",
} as const;

const productRef = { productId: z.string().optional(), productName: z.string().max(120).optional(), details: z.string().max(600).optional() };

export const AiRequest = z.discriminatedUnion("action", [
  z.object({ action: z.literal("daily-brief") }),
  z.object({ action: z.literal("analyze-store") }),
  z.object({ action: z.literal("advice"), topic: z.enum(Object.keys(ADVICE_TOPICS) as [AdviceTopic]) }),
  z.object({ action: z.literal("instagram-feed"), type: z.enum(Object.keys(FEED_TYPES) as [keyof typeof FEED_TYPES]), ...productRef }),
  z.object({ action: z.literal("instagram-stories"), goal: z.string().max(200).optional(), ...productRef }),
  z.object({ action: z.literal("instagram-reels"), type: z.enum(Object.keys(REELS_TYPES) as [keyof typeof REELS_TYPES]), ...productRef }),
  z.object({ action: z.literal("instagram-caption"), goal: z.string().max(200).optional(), ...productRef }),
  z.object({
    action: z.literal("whatsapp"),
    purpose: z.enum(Object.keys(WA_PURPOSES) as [keyof typeof WA_PURPOSES]),
    style: z.enum(Object.keys(WA_STYLES) as [keyof typeof WA_STYLES]),
    segment: ContactSegment.or(z.literal("todos")).optional(),
    ...productRef,
  }),
  z.object({
    action: z.literal("campaign"),
    type: CampaignType,
    productIds: z.array(z.string()).max(10).default([]),
    startDate: z.string(),
    endDate: z.string(),
    budget: z.number().min(0).max(1_000_000).default(0),
    notes: z.string().max(600).optional(),
    productName: z.string().max(120).optional(),
    productDetails: z.string().max(800).optional(),
  }),
  z.object({
    action: z.literal("studio"),
    productName: z.string().trim().min(2).max(120),
    price: z.number().min(0).max(1_000_000).optional(),
    description: z.string().max(800).optional(),
    audience: z.string().max(200).optional(),
    objective: z.string().max(200).optional(),
    // foto em data URL (jpeg/png/webp), até ~3,5 MB
    image: z.string().regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, "Imagem inválida").max(4_000_000).optional(),
  }),
  z.object({
    action: z.literal("ad-plan"),
    objective: AdObjective,
    placements: z.array(AdPlacement).min(1).max(5),
    dailyBudget: z.number().min(1).max(100_000).optional(),
    days: z.number().int().min(1).max(90).optional(),
    notes: z.string().max(600).optional(),
    ...productRef,
  }),
  z.object({ action: z.literal("report"), period: z.enum(["diario", "semanal", "mensal"]) }),
  z.object({ action: z.literal("crm-plan") }),
  z.object({ action: z.literal("calendar"), startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), days: z.number().int().min(1).max(31) }),
]);
export type AiRequest = z.infer<typeof AiRequest>;
export type AiAction = AiRequest["action"];

export type AiResponse<T = unknown> = { engine: "claude" | "regras"; data: T; warning?: string; generatedAt: string };
