import { z } from "zod";

// Mensagens de validação em português
z.config(z.locales.pt());

/**
 * Origem de cada dado. O sistema NUNCA mistura dados simulados com reais sem sinalizar.
 * - real: veio de uma integração oficial (Meta, WhatsApp API, PDV)
 * - manual: digitado pela equipe da loja
 * - simulado: exemplo para demonstração (pode ser apagado em Configurações)
 * - projecao: estimativa calculada pela IA/sistema (nunca é resultado)
 */
export const DataSource = z.enum(["real", "manual", "simulado", "projecao"]);
export type DataSource = z.infer<typeof DataSource>;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida (use AAAA-MM-DD)");
const money = z.coerce.number().min(0, "Valor não pode ser negativo").max(10_000_000);
const count = z.coerce.number().int().min(0).max(100_000_000);

/* ---------------- Produtos ---------------- */
export const ProductStatus = z.enum(["ativo", "pausado", "esgotado"]);
export const ProductInput = z.object({
  name: z.string().trim().min(2, "Informe o nome do produto").max(120),
  category: z.string().trim().min(2).max(60),
  price: money,
  cost: money.default(0),
  stock: count.default(0),
  unitsSold: count.default(0),
  entryDate: isoDate,
  status: ProductStatus.default("ativo"),
  description: z.string().max(1000).default(""),
  photoUrl: z.string().url().or(z.literal("")).default(""),
  source: DataSource.default("manual"),
});
export type ProductInput = z.infer<typeof ProductInput>;

/* ---------------- Métricas diárias ---------------- */
export const MetricInput = z.object({
  date: isoDate,
  source: DataSource.default("manual"),
  revenue: money.default(0), // vendas geradas pelo marketing (R$)
  orders: count.default(0),
  newCustomers: count.default(0),
  reach: count.default(0), // clientes alcançados
  igViews: count.default(0),
  igFollowers: count.default(0), // total de seguidores no dia
  engagement: count.default(0), // curtidas + comentários + salvamentos + compartilhamentos
  whatsappClicks: count.default(0),
  leads: count.default(0),
  adSpend: money.default(0),
  originInstagram: count.default(0),
  originWhatsapp: count.default(0),
  originLoja: count.default(0),
  originIndicacao: count.default(0),
  originAnuncio: count.default(0),
  notes: z.string().max(500).default(""),
});
export type MetricInput = z.infer<typeof MetricInput>;

/* ---------------- Campanhas ---------------- */
export const CampaignType = z.enum([
  "liquidacao", "novidades", "black-friday", "natal", "dia-das-maes", "dia-dos-namorados",
  "aniversario-loja", "queima-estoque", "relampago", "compre-ganhe", "cliente-vip",
  "indique-amiga", "lancamento-colecao",
]);
export type CampaignType = z.infer<typeof CampaignType>;
export const CampaignStatus = z.enum(["rascunho", "ativa", "pausada", "encerrada"]);

export const CampaignPlan = z.object({
  objective: z.string(),
  strategy: z.string(),
  audience: z.string(),
  product: z.string(),
  offer: z.string(),
  duration: z.string(),
  calendar: z.array(z.object({ day: z.string(), action: z.string(), channel: z.string() })),
  instagramPost: z.string(),
  stories: z.array(z.string()),
  reels: z.string(),
  whatsappMessage: z.string(),
  adSuggestion: z.string(),
  cta: z.string(),
  successMetrics: z.array(z.string()),
});
export type CampaignPlan = z.infer<typeof CampaignPlan>;

export const CampaignInput = z.object({
  name: z.string().trim().min(2).max(120),
  type: CampaignType,
  status: CampaignStatus.default("rascunho"),
  startDate: isoDate,
  endDate: isoDate,
  productIds: z.array(z.string()).default([]),
  budget: money.default(0),
  // resultados (preenchidos manualmente ou por integração)
  resultsSource: DataSource.default("manual"),
  revenue: money.default(0),
  spend: money.default(0),
  leads: count.default(0),
  sales: count.default(0),
  reach: count.default(0),
  plan: CampaignPlan.nullable().default(null),
  planEngine: z.enum(["claude", "regras", "manual"]).default("manual"),
  notes: z.string().max(1000).default(""),
});
export type CampaignInput = z.infer<typeof CampaignInput>;

/* ---------------- Calendário ---------------- */
export const CalendarKind = z.enum(["post", "story", "reels", "campanha", "promocao", "anuncio", "whatsapp"]);
export type CalendarKind = z.infer<typeof CalendarKind>;
export const CalendarStatus = z.enum(["ideia", "planejado", "produzido", "publicado", "analisado"]);
export type CalendarStatus = z.infer<typeof CalendarStatus>;
export const CalendarItemInput = z.object({
  date: isoDate,
  time: z.string().regex(/^\d{2}:\d{2}$/).or(z.literal("")).default(""),
  kind: CalendarKind,
  title: z.string().trim().min(2).max(160),
  description: z.string().max(4000).default(""),
  status: CalendarStatus.default("ideia"),
  campaignId: z.string().nullable().default(null),
  productId: z.string().nullable().default(null),
  origin: z.enum(["manual", "ia", "regras"]).default("manual"),
  // resultados do conteúdo depois de publicado (manual até a integração com a Meta)
  resultViews: count.default(0),
  resultEngagement: count.default(0),
  resultSales: count.default(0),
  resultNotes: z.string().max(500).default(""),
});
export type CalendarItemInput = z.infer<typeof CalendarItemInput>;

/* ---------------- Contatos (base para WhatsApp/CRM) ---------------- */
export const ContactSegment = z.enum(["novo", "recente", "vip", "inativo", "frequente"]);
export type ContactSegment = z.infer<typeof ContactSegment>;
export const ContactStage = z.enum(["lead-novo", "interessado", "cliente", "vip", "inativo"]);
export type ContactStage = z.infer<typeof ContactStage>;
export const PurchaseEntry = z.object({ date: isoDate, amount: money, product: z.string().max(120).default("") });
export type PurchaseEntry = z.infer<typeof PurchaseEntry>;

export const ContactInput = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/\D/g, ""))
    .refine((v) => v.length >= 10 && v.length <= 13, "WhatsApp inválido (inclua DDD)"),
  segment: ContactSegment.default("novo"),
  optIn: z.boolean().default(false), // consentimento para receber mensagens
  optInDate: isoDate.or(z.literal("")).default(""),
  optOut: z.boolean().default(false), // pediu para parar de receber
  lastPurchase: isoDate.or(z.literal("")).default(""),
  totalSpent: money.default(0),
  purchases: count.default(0),
  productsBought: z.array(z.string()).default([]),
  stage: ContactStage.default("lead-novo"),
  interest: z.string().max(200).default(""),
  productsViewed: z.array(z.string().max(120)).max(50).default([]),
  purchaseLog: z.array(PurchaseEntry).max(500).default([]),
  origin: z.string().max(60).default(""),
  notes: z.string().max(1000).default(""),
  source: DataSource.default("manual"),
});
export type ContactInput = z.infer<typeof ContactInput>;

/* ---------------- Campanhas de WhatsApp ---------------- */
export const WaCampaignInput = z.object({
  name: z.string().trim().min(2).max(120),
  segment: ContactSegment.or(z.literal("todos")),
  productName: z.string().max(120).default(""),
  message: z.string().trim().min(5).max(1500),
  scheduledDate: isoDate.or(z.literal("")).default(""),
  status: z.enum(["rascunho", "aprovada", "em-envio-manual", "concluida"]).default("rascunho"),
  sentContactIds: z.array(z.string()).default([]),
});
export type WaCampaignInput = z.infer<typeof WaCampaignInput>;

/* ---------------- Tarefas ---------------- */
export const TaskType = z.enum([
  "fotografar", "gravar-reels", "publicar-stories", "criar-campanha", "responder-clientes",
  "divulgar-promocao", "atualizar-catalogo", "criar-anuncio", "analisar-resultados", "outro",
]);
export const TaskInput = z.object({
  title: z.string().trim().min(2).max(160),
  type: TaskType.default("outro"),
  priority: z.enum(["alta", "media", "baixa"]).default("media"),
  date: isoDate,
  status: z.enum(["pendente", "fazendo", "feita"]).default("pendente"),
  assignee: z.string().max(60).default(""),
});
export type TaskInput = z.infer<typeof TaskInput>;

/* ---------------- Biblioteca de conteúdos gerados ---------------- */
export const SavedContentInput = z.object({
  module: z.enum(["instagram", "whatsapp", "marketing-ia", "campanha", "relatorios", "estudio", "publicidade"]),
  kind: z.string().max(60),
  title: z.string().max(160),
  payload: z.unknown(),
  engine: z.enum(["claude", "regras"]),
});
export type SavedContentInput = z.infer<typeof SavedContentInput>;

/* ---------------- Anúncios (Meta Ads) ---------------- */
export const AdObjective = z.enum(["vendas", "mensagens-whatsapp", "trafego", "alcance-local", "reconhecimento", "engajamento"]);
export type AdObjective = z.infer<typeof AdObjective>;
export const AdPlacement = z.enum(["instagram-feed", "stories", "reels", "facebook", "whatsapp"]);
export type AdPlacement = z.infer<typeof AdPlacement>;
export const AdPlan = z.object({
  objective: z.string().describe("Objetivo de campanha no Gerenciador de Anúncios e por quê"),
  audience: z.string(),
  region: z.string(),
  ageRange: z.string().describe("Faixa de idade sugerida, ex.: 22 a 45"),
  interests: z.array(z.string()),
  creative: z.string().describe("Descrição do criativo: formato, cenas ou foto, texto na arte"),
  primaryText: z.string(),
  headline: z.string(),
  cta: z.string(),
  dailyBudget: z.number(),
  durationDays: z.number(),
  testStrategy: z.string().describe("Como testar (A/B de criativo ou público) e quando decidir"),
  successMetric: z.string().describe("O número que diz se o anúncio deu certo"),
});
export type AdPlan = z.infer<typeof AdPlan>;
export const AdInput = z.object({
  name: z.string().trim().min(2).max(120),
  objective: AdObjective,
  placements: z.array(AdPlacement).min(1).default(["instagram-feed", "stories"]),
  productId: z.string().nullable().default(null),
  productName: z.string().max(120).default(""),
  status: z.enum(["rascunho", "ativo", "pausado", "encerrado"]).default("rascunho"),
  dailyBudget: money.default(20),
  startDate: isoDate,
  days: count.default(7),
  plan: AdPlan.nullable().default(null),
  planEngine: z.enum(["claude", "regras", "manual"]).default("manual"),
  // resultados: manuais até a Meta estar conectada
  resultsSource: DataSource.default("manual"),
  spend: money.default(0),
  impressions: count.default(0),
  clicks: count.default(0),
  conversations: count.default(0),
  sales: count.default(0),
  revenue: money.default(0),
  notes: z.string().max(1000).default(""),
});
export type AdInput = z.infer<typeof AdInput>;

/* ---------------- Histórico das automações ---------------- */
export const AutomationRunInput = z.object({
  automationId: z.string().max(60),
  key: z.string().max(200), // evita repetir a mesma ação (ex.: "parado:<produto>:2026-12")
  date: isoDate,
  summary: z.string().max(500),
  refType: z.enum(["task", "campaign", "calendar", "report", "none"]).default("none"),
  refId: z.string().nullable().default(null),
});
export type AutomationRunInput = z.infer<typeof AutomationRunInput>;

/* ---------------- Configurações da loja ---------------- */
export const SettingsInput = z.object({
  storeName: z.string().max(80).default("Day Store Acessórios"),
  city: z.string().max(80).default(""),
  instagram: z.string().max(60).default(""),
  whatsapp: z.string().max(20).default(""),
  audience: z.string().max(300).default("Mulheres de 18 a 45 anos que gostam de moda, presentes e acessórios com bom preço"),
  tone: z.string().max(200).default("Elegante, próximo e feminino, sem exageros"),
  differentials: z.string().max(400).default(""),
  bestHours: z.string().max(100).default("12h e 19h"),
  monthlyGoal: money.default(0),
  // automações ligadas/desligadas (id -> ligada). Ausente = usa o padrão da automação.
  automations: z.record(z.string(), z.boolean()).default({}),
});
export type SettingsInput = z.infer<typeof SettingsInput>;

/* ---------------- Registro de coleções ---------------- */
export const collections = {
  products: ProductInput,
  metrics: MetricInput,
  campaigns: CampaignInput,
  calendar: CalendarItemInput,
  contacts: ContactInput,
  wa_campaigns: WaCampaignInput,
  tasks: TaskInput,
  saved_contents: SavedContentInput,
  ads: AdInput,
  automation_runs: AutomationRunInput,
} as const;
export type CollectionName = keyof typeof collections;
export const collectionNames = Object.keys(collections) as CollectionName[];

export type WithMeta<T> = T & { id: string; createdAt: string; updatedAt: string };
export type Product = WithMeta<ProductInput>;
export type Metric = WithMeta<MetricInput>;
export type Campaign = WithMeta<CampaignInput>;
export type CalendarItem = WithMeta<CalendarItemInput>;
export type Contact = WithMeta<ContactInput>;
export type WaCampaign = WithMeta<WaCampaignInput>;
export type Task = WithMeta<TaskInput>;
export type SavedContent = WithMeta<SavedContentInput>;
export type Ad = WithMeta<AdInput>;
export type AutomationRun = WithMeta<AutomationRunInput>;

export type CollectionRecord = {
  products: Product;
  metrics: Metric;
  campaigns: Campaign;
  calendar: CalendarItem;
  contacts: Contact;
  wa_campaigns: WaCampaign;
  tasks: Task;
  saved_contents: SavedContent;
  ads: Ad;
  automation_runs: AutomationRun;
};

export function isCollection(name: string): name is CollectionName {
  return (collectionNames as string[]).includes(name);
}
