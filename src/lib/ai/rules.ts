/**
 * MOTOR DE REGRAS — gera conteúdo e estratégia sem IA externa.
 * Usado quando ANTHROPIC_API_KEY não está configurada ou quando a IA falha.
 * A interface sempre sinaliza quando o conteúdo veio daqui ("motor de regras").
 */
import { brl, formatDateBR, pct, WEEKDAYS, addDays, diffDays } from "@/lib/metrics";
import type { CampaignType } from "@/lib/schemas";
import { productRecommendation, suggestKits, type BusinessContext, type ProductInsight } from "./context";
import {
  FEED_TYPES, REELS_TYPES, WA_PURPOSES, WA_STYLES,
  type AiRequest, type CalendarPlan, type CampaignResult, type CaptionSet, type DailyBrief,
  type FeedPost, type ReelsScript, type StoreReport, type StorySequence, type WhatsAppMessages,
} from "./schemas";

type Req<A extends AiRequest["action"]> = Extract<AiRequest, { action: A }>;

const rand = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
const seeded = <T,>(arr: readonly T[], seed: string): T => {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return arr[h % arr.length];
};

/* ===================== Produto ===================== */

type ProductLike = { name: string; price: number | null; category: string; description: string; insight?: ProductInsight };

function resolveProduct(ctx: BusinessContext, req: { productId?: string; productName?: string; details?: string }, prefer?: (p: ProductInsight) => number): ProductLike {
  if (req.productId) {
    const p = ctx.products.find((x) => x.id === req.productId);
    if (p) return { name: p.name, price: p.price, category: p.category, description: req.details || p.description, insight: p };
  }
  if (req.productName?.trim()) return { name: req.productName.trim(), price: null, category: "acessório", description: req.details ?? "" };
  if (ctx.products.length) {
    const sorted = [...ctx.products].filter((p) => p.stock > 0 || p.unitsSold > 0).sort((a, b) => (prefer ? prefer(b) - prefer(a) : b.viralScore - a.viralScore));
    const p = sorted[0] ?? ctx.products[0];
    return { name: p.name, price: p.price, category: p.category, description: req.details || p.description, insight: p };
  }
  return { name: "nossa nova coleção de acessórios", price: null, category: "acessórios", description: req.details ?? "" };
}

const priceText = (p: ProductLike) => (p.price ? ` por ${brl(p.price)}` : "");
const handle = (ctx: BusinessContext) => (ctx.settings.instagram ? `@${ctx.settings.instagram.replace(/^@/, "")}` : "@daystore");
const cityTag = (ctx: BusinessContext) => ctx.settings.city.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");

function hashtags(ctx: BusinessContext, p: ProductLike, extra: string[] = []) {
  const cat = p.category.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
  const city = cityTag(ctx);
  const base = ["#daystore", "#daystoreacessorios", "#acessoriosfemininos", "#bijuterias", "#modafeminina", "#lookdodia", "#presenteparaela"];
  const tags = [...base, cat ? `#${cat}` : "", city ? `#acessorios${city}` : "", city ? `#${city}` : "", ...extra];
  return [...new Set(tags.filter(Boolean))].slice(0, 14);
}

function bestTime(ctx: BusinessContext) {
  return ctx.settings.bestHours || "12h ou 19h";
}

/* ===================== Dia da semana ===================== */

const WEEK_PLAN: Record<number, { theme: string; format: string; kind: "post" | "reels" | "story" | "promocao" | "campanha" }> = {
  1: { theme: "Conteúdo de desejo + produto da semana", format: "Post de desejo (carrossel)", kind: "post" },
  2: { theme: "Reels mostrando novidades", format: "Reels de novidades", kind: "reels" },
  3: { theme: "Prova social + cliente", format: "Post de prova social", kind: "post" },
  4: { theme: "Campanha promocional", format: "Post promocional", kind: "campanha" },
  5: { theme: "Oferta para gerar vendas no fim de semana", format: "Post de vendas + Stories", kind: "promocao" },
  6: { theme: "Stories com produtos e chamadas para a loja", format: "Sequência de Stories", kind: "story" },
  0: { theme: "Relacionamento e antecipação de novidades", format: "Post de relacionamento", kind: "post" },
};

function productForDay(ctx: BusinessContext): ProductInsight | null {
  const ps = ctx.products.filter((p) => p.stock > 0);
  if (!ps.length) return null;
  const wd = ctx.weekday;
  const score = (p: ProductInsight) => {
    let s = p.viralScore;
    if ((wd === 4 || wd === 5) && p.tags.includes("parado")) s += 60;
    if (wd === 2 && p.tags.includes("novo")) s += 60;
    if (wd === 1 && p.tags.includes("alta-margem")) s += 40;
    if (wd === 3 && p.tags.includes("mais-vendido")) s += 60;
    if (p.tags.includes("ultimas-unidades")) s += 15;
    return s;
  };
  const top = [...ps].sort((a, b) => score(b) - score(a)).slice(0, 3);
  return seeded(top, ctx.today);
}

/* ===================== Briefing do dia ===================== */

export function dailyBrief(ctx: BusinessContext): DailyBrief {
  const plan = WEEK_PLAN[ctx.weekday];
  const product = productForDay(ctx);
  const pName = product?.name ?? "um produto da vitrine";
  const nextDate = ctx.upcoming[0];
  const attention = ctx.campaigns.find((c) => c.health.level === "atencao");
  const activeCount = ctx.campaigns.filter((c) => c.status === "ativa").length;

  let priority: string;
  if (!ctx.products.length) priority = "Cadastrar os produtos principais no catálogo para que as recomendações fiquem precisas.";
  else if (attention) priority = `Corrigir a campanha "${attention.name}": ${attention.health.reason.toLowerCase()}.`;
  else if (nextDate && nextDate.daysLeft <= 25) priority = `Preparar e divulgar a campanha de ${nextDate.name} (faltam ${nextDate.daysLeft} dias).`;
  else if (ctx.calendarToday.length === 0) priority = `Publicar o conteúdo do dia: ${plan.theme.toLowerCase()} com ${pName}.`;
  else priority = `Executar os ${ctx.calendarToday.length} conteúdos planejados para hoje e responder rápido no WhatsApp.`;

  const headline =
    nextDate && nextDate.daysLeft <= 25
      ? `Hoje é dia de aquecer as vendas de ${nextDate.name}: ${pName} na vitrine e mensagem para quem já compra com você.`
      : `${WEEKDAYS[ctx.weekday]} pede ${plan.theme.toLowerCase()}. Foque em ${pName} e leve as clientes para o WhatsApp.`;

  const storySteps = [
    `Story 1 (curiosidade): close em ${pName} com enquete "Usaria? Sim / Muito"`,
    `Story 2 (produto): vídeo de 10s mostrando ${pName} em uso, com o preço na tela`,
    "Story 3 (benefício): por que essa peça valoriza o look (combina com tudo, leve, presenteável)",
    "Story 4 (prova social): print de mensagem ou foto de cliente usando (com autorização)",
    "Story 5 (CTA): link/figurinha do WhatsApp: \"Reserve a sua agora\"",
  ];

  const segment = ctx.contacts.bySegment.vip ? "Clientes VIP" : ctx.contacts.bySegment.inativo ? "Clientes inativos" : "Clientes recentes";
  const waMsg =
    segment === "Clientes inativos"
      ? `Oi, [nome]! Aqui é da ${ctx.settings.storeName} 💗 Sentimos sua falta! Chegaram peças lindas e separei uma novidade que é a sua cara: ${pName}${product ? ` por ${brl(product.price)}` : ""}. Quer que eu te mande fotos? (Se não quiser mais receber mensagens, é só responder SAIR.)`
      : `Oi, [nome]! Tudo bem? ✨ Separei uma peça que acabou de ganhar destaque aqui na ${ctx.settings.storeName}: ${pName}${product ? ` por ${brl(product.price)}` : ""}. Posso reservar uma para você? (Para não receber mais mensagens, responda SAIR.)`;

  const tasks: DailyBrief["tasks"] = [];
  if (attention) tasks.push({ title: `Revisar campanha "${attention.name}"`, priority: "alta" });
  if (product) tasks.push({ title: `Fotografar/gravar ${product.name} para o ${plan.format.toLowerCase()}`, priority: "alta" });
  tasks.push({ title: "Publicar a sequência de 5 Stories do dia", priority: "alta" });
  tasks.push({ title: `Enviar mensagem de WhatsApp para ${segment.toLowerCase()} (somente quem autorizou)`, priority: "media" });
  if (!ctx.hasMetrics) tasks.push({ title: "Registrar os resultados de hoje no dashboard (vendas, visualizações, cliques)", priority: "media" });
  if (nextDate) tasks.push({ title: `Planejar conteúdos de ${nextDate.name}`, priority: nextDate.daysLeft <= 15 ? "alta" : "media" });

  const budget = ctx.last30.roas !== null && ctx.last30.roas >= 3 ? "R$ 25 a R$ 30 por dia, por 5 dias" : "R$ 15 a R$ 20 por dia, por 5 dias";

  return {
    headline,
    priority,
    post: {
      format: plan.format,
      title: `${plan.theme}${product ? `: ${product.name}` : ""}`,
      description:
        plan.kind === "reels"
          ? `Grave um Reels de 15s abrindo a embalagem e mostrando ${pName} em uso. Texto na tela: "Chegou e já é favorito". Publique às ${bestTime(ctx)}.`
          : plan.kind === "story"
            ? `Faça a sequência de Stories abaixo e termine convidando para visitar a loja${ctx.settings.city ? ` em ${ctx.settings.city}` : ""}.`
            : `Foto bem iluminada de ${pName} em fundo claro (rosa blush ou champagne), legenda curta com benefício + preço e CTA para o WhatsApp.`,
    },
    product: product
      ? { name: product.name, reason: productRecommendation(product) }
      : { name: "Cadastre seus produtos", reason: "Sem produtos no catálogo, a IA não consegue escolher o melhor para divulgar." },
    story: { idea: `Sequência estratégica de 5 Stories com ${pName}`, steps: storySteps },
    campaignAttention: attention
      ? {
          name: attention.name,
          issue: attention.health.reason,
          action:
            attention.spend > 0 && attention.sales === 0
              ? "Troque o criativo por um vídeo mostrando o produto em uso e revise o público antes de investir mais."
              : "Registre os resultados e reforce a divulgação com Stories + mensagem no WhatsApp hoje.",
        }
      : activeCount === 0 && nextDate
        ? { name: `Sem campanha ativa`, issue: `${nextDate.name} está chegando e não há campanha ativa.`, action: `Crie a campanha de ${nextDate.name} na Central de Campanhas.` }
        : null,
    whatsapp: { segment, message: waMsg },
    adTest: {
      idea: product
        ? `Anúncio de Reels (alcance local) com ${product.name}${product.tags.includes("alta-margem") ? ", produto de margem alta, ideal para aquisição" : ""}, objetivo "mensagens no WhatsApp".`
        : "Anúncio de Reels mostrando a vitrine da loja, objetivo \"mensagens no WhatsApp\", raio de 5 km.",
      budget,
    },
    tasks: tasks.slice(0, 6),
  };
}

/* ===================== Analisar minha loja ===================== */

export function analyzeStore(ctx: BusinessContext): StoreReport {
  const { last30: t, prev30: p } = ctx;
  const problems: string[] = [];
  const opps: string[] = [];
  const stalled = ctx.products.filter((x) => x.tags.includes("parado"));
  const highMargin = ctx.products.filter((x) => x.tags.includes("alta-margem"));
  const viral = ctx.products.filter((x) => x.tags.includes("potencial-viral"));
  const noCost = ctx.products.filter((x) => x.margin === null);

  let diagnosis: string;
  if (!ctx.hasMetrics) {
    diagnosis =
      "Ainda não há resultados registrados nos últimos 30 dias, então o diagnóstico se baseia no catálogo, nas campanhas e no calendário. Para a IA medir o que funciona, registre todo dia as vendas vindas do marketing, as visualizações do Instagram e os cliques no WhatsApp.";
    problems.push("Sem registro de resultados: hoje não dá para saber qual conteúdo ou campanha traz vendas.");
  } else {
    const rv = p.revenue > 0 ? (t.revenue - p.revenue) / p.revenue : null;
    diagnosis = `Nos últimos 30 dias o marketing gerou ${brl(t.revenue)} em ${t.orders} pedidos${rv !== null ? ` (${rv >= 0 ? "+" : ""}${pct(rv)} em relação aos 30 dias anteriores)` : ""}. ${
      t.adSpend > 0 ? `Foram investidos ${brl(t.adSpend)} em anúncios, com retorno de ${(t.roas ?? 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}x (cada R$ 1 virou ${brl(t.roas ?? 0)}).` : "Não houve investimento em anúncios registrado."
    } ${t.whatsappClicks > 0 ? `O WhatsApp recebeu ${t.whatsappClicks} cliques e ${t.leads} contatos.` : ""}`.trim();
    if (ctx.simulatedShare > 0) diagnosis += ` Atenção: ${Math.round(ctx.simulatedShare * 100)}% desses números são dados SIMULADOS de exemplo.`;
    if (rv !== null && rv < -0.1) problems.push(`As vendas pelo marketing caíram ${pct(Math.abs(rv))} em relação ao mês anterior.`);
    if (t.roas !== null && t.roas < 2) problems.push(`Os anúncios estão com retorno baixo (${t.roas.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}x). Abaixo de 2x, normalmente a conta não fecha.`);
    if (t.leads > 0 && t.conversion !== null && t.conversion < 0.2) problems.push(`Só ${pct(t.conversion)} dos contatos viraram pedido: falta acompanhamento no WhatsApp.`);
    if (t.engagementRate !== null && t.engagementRate < 0.03) problems.push("O engajamento do Instagram está baixo para o número de visualizações: os conteúdos não estão gerando conversa.");
    if (t.followerGrowth !== null && t.followerGrowth <= 0) problems.push("O Instagram não ganhou seguidores no período.");
    if (t.roas !== null && t.roas >= 3) opps.push(`Os anúncios estão dando ${t.roas.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}x de retorno: dá para aumentar o orçamento aos poucos (20% a cada 3 dias).`);
    if (t.whatsappClicks > 0 && t.leads < t.whatsappClicks * 0.5) opps.push("Muitos cliques no WhatsApp não viram conversa: use uma mensagem automática de boas-vindas com catálogo.");
  }
  if (stalled.length) problems.push(`${stalled.length} produto(s) parado(s) no estoque há mais de 45 dias (ex.: ${stalled.slice(0, 3).map((x) => x.name).join(", ")}).`);
  if (noCost.length && ctx.products.length) problems.push(`${noCost.length} produto(s) sem custo cadastrado: a IA não consegue calcular a margem deles.`);
  if (!ctx.campaigns.some((c) => c.status === "ativa")) problems.push("Nenhuma campanha ativa no momento.");
  if (ctx.calendarNext7.length < 5) problems.push(`Só ${ctx.calendarNext7.length} conteúdo(s) planejado(s) para os próximos 7 dias. O ideal é pelo menos 1 por dia.`);
  if (ctx.contacts.optIn < 30) opps.push(`Você tem ${ctx.contacts.optIn} contato(s) com autorização para WhatsApp. Crie uma ação para captar mais (ex.: "entre na lista VIP e ganhe 10% na primeira compra").`);
  if (!ctx.products.length) problems.push("O catálogo está vazio: cadastre os produtos para receber recomendações específicas.");

  ctx.upcoming.slice(0, 2).forEach((d) => opps.push(`${d.name} em ${d.daysLeft} dias (${formatDateBR(d.date)}): monte kits presenteáveis e comece a divulgar já.`));
  if (highMargin.length) opps.push(`${highMargin.length} produto(s) com margem acima de 60% permitem oferecer brinde ou frete grátis sem perder lucro.`);
  if (viral.length) opps.push(`${viral.slice(0, 3).map((x) => x.name).join(", ")} têm cara de viral: teste em Reels curtos.`);
  const kits = suggestKits(ctx.products);
  if (kits.length) opps.push(`Kit sugerido: ${kits[0].products.map((x) => x.name).join(" + ")} por ${brl(kits[0].suggestedPrice)} (de ${brl(kits[0].total)}).`);
  if (!opps.length) opps.push("Organizar um calendário fixo de conteúdo e um registro diário de resultados já coloca a loja à frente da maioria.");

  const promo = [...ctx.products]
    .filter((x) => x.stock > 0)
    .sort((a, b) => b.viralScore + (b.tags.includes("parado") ? 40 : 0) - (a.viralScore + (a.tags.includes("parado") ? 40 : 0)))
    .slice(0, 5)
    .map((x) => ({ name: x.name, reason: productRecommendation(x) }));

  const next = ctx.upcoming[0];
  const strategy = next
    ? `Concentrar a próxima semana em ${next.name}: conteúdo de desejo no Instagram, kits presenteáveis com preço fechado, mensagem VIP no WhatsApp para quem já comprou e um anúncio local de Reels com orçamento pequeno e controlado. Produtos parados entram nos kits para girar estoque sem queimar margem.`
    : "Criar rotina: 1 post + 5 Stories por dia, 3 Reels por semana, 1 campanha ativa por vez e mensagens semanais no WhatsApp para quem autorizou. Produtos de alta margem vão para anúncios de aquisição; produtos parados vão para kits e ofertas relâmpago.";

  const today = ctx.today;
  const weekPlan = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today, i);
    const wd = (ctx.weekday + i) % 7;
    const wp = WEEK_PLAN[wd];
    const actions = [wp.theme];
    if (wd === 5) actions.push("Mensagem de WhatsApp com a oferta do fim de semana");
    if (wd === 1) actions.push("Definir o produto da semana e fotografar");
    if (wd === 3) actions.push("Pedir fotos/depoimentos de clientes");
    if (wd === 0) actions.push("Analisar resultados da semana e planejar a próxima");
    return { day: `${WEEKDAYS[wd]} (${formatDateBR(d).slice(0, 5)})`, actions };
  });

  const todayPlan = dailyBrief(ctx).tasks.map((x) => x.title);

  return { diagnosis, problems: problems.slice(0, 6), opportunities: opps.slice(0, 6), productsToPromote: promo, strategy, todayPlan, weekPlan };
}

/* ===================== Instagram ===================== */

const FEED_HOOKS: Record<keyof typeof FEED_TYPES, (p: ProductLike) => string[]> = {
  produto: (p) => [`${p.name}: o detalhe que muda o look`, `Conheça ${p.name}`, `A peça que faltava no seu porta-joias`],
  promocional: (p) => [`Só esta semana: ${p.name} com condição especial`, `Preço especial em ${p.name}`, `Oferta que não se repete tão cedo`],
  novidades: (p) => [`Chegou! ${p.name}`, `Novidade fresquinha na Day Store`, `Acabou de chegar e já é favorita`],
  institucional: () => ["Por trás da Day Store", "Cada peça escolhida a dedo para você", "Quem somos e por que fazemos isso"],
  "prova-social": (p) => [`Elas aprovaram: ${p.name}`, "O que nossas clientes dizem", "A peça mais elogiada do mês"],
  desejo: (p) => [`Imagine ${p.name} no seu próximo look`, "Aquele brilho que você merece", "Elegância nos detalhes"],
  vendas: (p) => [`${p.name}${priceText(p)}`, "Garanta a sua antes que acabe", "Peça já pelo WhatsApp"],
  curiosidade: () => ["Você sabia que o acessório certo muda até a sua postura?", "3 erros ao combinar acessórios", "O segredo das mulheres que estão sempre arrumadas"],
  relacionamento: () => ["Conta pra gente: qual seu acessório favorito?", "Um recado para você que acompanha a Day Store", "Qual combinação você usaria?"],
};

export function instagramFeed(ctx: BusinessContext, req: Req<"instagram-feed">): FeedPost {
  const p = resolveProduct(ctx, req, req.type === "promocional" ? (x) => (x.tags.includes("parado") ? 100 : 0) + x.viralScore : undefined);
  const hook = rand(FEED_HOOKS[req.type](p));
  const store = ctx.settings.storeName;
  const wa = ctx.settings.whatsapp ? `📲 WhatsApp: ${ctx.settings.whatsapp}` : "📲 Chama no WhatsApp (link na bio)";
  const desc = p.description ? `${p.description.trim().replace(/\.$/, "")}.` : "";
  const bodies: Record<keyof typeof FEED_TYPES, string> = {
    produto: `✨ ${p.name}${priceText(p)}\n\n${desc || "Delicada, versátil e com acabamento impecável."} Combina com o look do trabalho, do happy hour e daquele encontro especial.\n\n💗 Peça única para quem gosta de se sentir bonita todos os dias.`,
    promocional: `🔥 ${hook}\n\n${p.name}${priceText(p)} com condição especial por tempo limitado.\n${desc}\n\n⏳ Válido enquanto durar o estoque.`,
    novidades: `🆕 ${hook}\n\n${p.name} acabou de chegar na ${store}. ${desc || "Tendência, delicadeza e preço que cabe no bolso."}\n\n👀 Quem viu primeiro já está garantindo a sua.`,
    institucional: `💗 ${hook}\n\nNa ${store}, cada acessório é escolhido pensando em mulheres reais: que trabalham, cuidam, sonham e merecem se sentir lindas.\n\nObrigada por fazer parte da nossa história. ✨`,
    "prova-social": `⭐ ${hook}\n\n"Recebi muitos elogios!" é a frase que mais ouvimos de quem levou ${p.name}.\n\n💬 E você, já tem a sua? Marque aqui uma amiga que precisa conhecer.`,
    desejo: `✨ ${hook}\n\n${p.name}: o toque final que transforma um look simples em inesquecível. ${desc}\n\n💗 Porque detalhes falam muito sobre você.`,
    vendas: `🛍️ ${hook}\n\n${p.name}${priceText(p)}. ${desc}\n\n✅ Pronta entrega\n✅ Embalagem para presente\n✅ Atendimento pelo WhatsApp`,
    curiosidade: `🤔 ${hook}\n\nO acessório é o que dá identidade ao look. Uma peça bem escolhida, como ${p.name}, valoriza o rosto, ilumina e deixa tudo mais elegante.\n\n💡 Salve este post para lembrar na hora de se arrumar!`,
    relacionamento: `💬 ${hook}\n\nQueremos conhecer você melhor! Responda nos comentários e vamos escolher a próxima novidade da ${store} juntas. 💗`,
  };
  const cta = req.type === "relacionamento" || req.type === "curiosidade" ? "Comente e salve o post 💗" : `Reserve a sua pelo WhatsApp 📲`;
  return {
    title: `${FEED_TYPES[req.type]}: ${p.name}`,
    hook,
    visual:
      req.type === "institucional"
        ? "Foto da loja ou da equipe embalando pedidos, luz natural, paleta rosa blush e champagne."
        : `Foto de ${p.name} em fundo claro (rosa blush, champagne ou mármore), luz natural lateral, close nos detalhes. Carrossel: 1) peça sozinha 2) peça em uso 3) detalhe do acabamento 4) arte com preço e CTA.`,
    caption: `${bodies[req.type]}\n\n👉 ${cta}\n${wa}\n📍 ${handle(ctx)}`,
    cta,
    hashtags: hashtags(ctx, p),
    bestTime: bestTime(ctx),
  };
}

export function instagramStories(ctx: BusinessContext, req: Req<"instagram-stories">): StorySequence {
  const p = resolveProduct(ctx, req);
  return {
    title: `Sequência de Stories: ${p.name}`,
    bestTime: `Comece às ${bestTime(ctx).split(" ")[0]} e espalhe os stories ao longo de 2 horas`,
    stories: [
      { goal: "Criar curiosidade", visual: `Close desfocado de ${p.name} ou só a embalagem`, text: "Chegou uma coisa aqui que vocês vão AMAR... 👀", interaction: "Enquete: \"Quer ver?\" Sim / MUITO" },
      { goal: "Apresentar o produto", visual: `Vídeo de 10s revelando ${p.name} com boa luz`, text: `${p.name}${priceText(p)} ✨`, interaction: "Nenhuma" },
      { goal: "Mostrar benefício", visual: "Peça em uso combinada com um look do dia a dia", text: "Combina com tudo e deixa qualquer look mais elegante 💗", interaction: "Caixinha: \"Com qual look você usaria?\"" },
      { goal: "Prova social", visual: "Print de elogio de cliente ou foto de cliente usando (com autorização)", text: "Olha o que a cliente falou 🥹", interaction: "Reação com emoji" },
      { goal: "CTA para WhatsApp", visual: "Arte limpa com a peça e o preço", text: req.goal || "Poucas unidades! Reserve a sua pelo WhatsApp 📲", interaction: "Figurinha de link para o WhatsApp" },
    ],
  };
}

export function instagramReels(ctx: BusinessContext, req: Req<"instagram-reels">): ReelsScript {
  const p = resolveProduct(ctx, req);
  const hooks: Record<keyof typeof REELS_TYPES, string[]> = {
    vendas: [`Se você ainda não tem ${p.name}, precisa ver isso`, "Esse é o acessório que mais vendeu essa semana"],
    viral: ["Ninguém te conta isso sobre acessórios...", "POV: você descobriu a loja que tem tudo que você queria"],
    novidades: ["Chegou e eu precisava mostrar pra vocês", "Unboxing das novidades da semana 📦"],
    bastidores: ["Um dia separando os pedidos de vocês", "Como escolhemos cada peça da Day Store"],
    tendencias: ["A tendência que está em todo lugar e custa menos do que você imagina", "3 formas de usar a tendência do momento"],
    produtos: [`3 jeitos de usar ${p.name}`, `${p.name}: do trabalho ao jantar`],
    ofertas: ["Só hoje: corre que é por tempo limitado", "Preço de outra época? Só até domingo!"],
  };
  const audio: Record<keyof typeof REELS_TYPES, string> = {
    vendas: "Pop animado em alta no Reels (escolha nos áudios em tendência do app)",
    viral: "Áudio em tendência da semana com batida marcada para cortes rápidos",
    novidades: "Som de unboxing (ASMR) + trilha leve e feminina",
    bastidores: "Lo-fi suave e aconchegante",
    tendencias: "Áudio em alta na aba de tendências do Instagram",
    produtos: "Trilha elegante tipo lounge/house suave",
    ofertas: "Batida energética com contagem regressiva",
  };
  const hook = rand(hooks[req.type]);
  const scenes =
    req.type === "bastidores"
      ? [
          { scene: "Mãos abrindo caixas de novidades na bancada", screenText: hook, narration: "Hoje vou mostrar como chega cada pedido de vocês.", seconds: 3 },
          { scene: "Separando peças e conferindo acabamento", screenText: "Cada peça é conferida 🔍", narration: "A gente confere tudo antes de enviar.", seconds: 4 },
          { scene: `Embalando ${p.name} com papel de seda e laço`, screenText: "Embalagem pronta para presentear 🎀", narration: "E embala com todo o carinho.", seconds: 5 },
          { scene: "Pacote finalizado com o cartão da loja", screenText: "Pedido saindo! 💗", narration: "Quer receber o seu? Chama no WhatsApp.", seconds: 3 },
        ]
      : [
          { scene: `Close rápido em ${p.name}`, screenText: hook, narration: hook, seconds: 3 },
          { scene: "Peça em uso, câmera acompanhando o movimento", screenText: `${p.name} ✨`, narration: "Olha o caimento e o brilho.", seconds: 4 },
          { scene: "Transição para um segundo look (do dia para a noite)", screenText: "Do trabalho ao jantar", narration: "Combina com tudo, do básico ao arrumado.", seconds: 4 },
          { scene: "Detalhe do acabamento + embalagem de presente", screenText: p.price ? `${brl(p.price)}${req.type === "ofertas" ? " só até domingo" : ""}` : "Pronta entrega", narration: "Pronta entrega e embalagem para presente.", seconds: 3 },
        ];
  const cta = "Comenta EU QUERO ou chama no WhatsApp 📲";
  return {
    title: `${REELS_TYPES[req.type]}: ${p.name}`,
    hook,
    scenes,
    product: `${p.name}${priceText(p)}`,
    audio: audio[req.type],
    cta,
    caption: `${hook} ✨\n\n${p.name}${priceText(p)}. ${p.description || "Pronta entrega e embalagem para presente."}\n\n👉 ${cta}`,
    hashtags: hashtags(ctx, p, ["#reels", "#reelsinstagram"]),
  };
}

export function instagramCaption(ctx: BusinessContext, req: Req<"instagram-caption">): CaptionSet {
  const p = resolveProduct(ctx, req);
  const goal = req.goal ? ` ${req.goal.trim()}` : "";
  const wa = "Chama no WhatsApp (link na bio) 📲";
  return {
    title: `Legendas para ${p.name}`,
    cta: wa,
    hashtags: hashtags(ctx, p),
    options: [
      { style: "Persuasiva", caption: `✨ Sabe aquele acessório que faz você se sentir pronta para qualquer ocasião? É ${p.name}.${goal}\n\n💗 Elegante, versátil e${p.price ? ` por apenas ${brl(p.price)}` : " com preço que cabe no bolso"}.\n\n👉 ${wa}` },
      { style: "Curta e direta", caption: `${p.name}${priceText(p)} ✨ Pronta entrega.${goal}\n👉 ${wa}` },
      { style: "Emocional", caption: `Tem dias em que um detalhe muda tudo. 💗\n${p.name} é esse detalhe: delicado, marcante e do seu jeito.${goal}\n\nPara você ou para presentear alguém especial. 🎁\n👉 ${wa}` },
      { style: "Urgência verdadeira", caption: `⏳ ${p.insight && p.insight.stock > 0 && p.insight.stock <= 5 ? `Restam só ${p.insight.stock} unidades` : "Estoque limitado"} de ${p.name}!${goal}\n\nQuem gosta de sair na frente já garantiu a sua. ✨\n👉 ${wa}` },
    ],
  };
}

/* ===================== WhatsApp ===================== */

export function whatsappMessages(ctx: BusinessContext, req: Req<"whatsapp">): WhatsAppMessages {
  const p = resolveProduct(ctx, req, req.purpose === "ultimas-unidades" ? (x) => (x.tags.includes("ultimas-unidades") ? 100 : 0) : undefined);
  const store = ctx.settings.storeName;
  const city = ctx.settings.city ? ` em ${ctx.settings.city}` : "";
  const next = ctx.upcoming[0];
  const optOut = "\n\n(Se não quiser mais receber nossas mensagens, responda SAIR.)";
  const pp = `${p.name}${priceText(p)}`;

  const core: Record<keyof typeof WA_PURPOSES, string> = {
    novidades: `chegaram novidades lindas aqui na ${store}, e a ${pp} é a minha favorita`,
    promocao: `a ${pp} está com uma condição especial por poucos dias`,
    vip: `por você ser uma cliente especial, separei em primeira mão a ${pp} antes de mostrar para todo mundo`,
    inativos: `faz um tempinho que você não passa por aqui e sentimos sua falta! Chegaram peças novas, como a ${pp}`,
    recuperacao: `vi que você se interessou pela ${pp}. Ela ainda está disponível e posso reservar para você`,
    "nao-comprou": `você me perguntou sobre a ${pp} e eu queria saber se ficou alguma dúvida. Posso te mandar mais fotos ou um vídeo`,
    lancamento: `amanhã lançamos a nova coleção e você é uma das primeiras a saber! Destaque: ${pp}`,
    "oferta-dia": `a oferta de hoje é a ${pp}, válida só até o fim do dia`,
    "ultimas-unidades": `restam ${p.insight?.stock && p.insight.stock <= 5 ? `só ${p.insight.stock}` : "poucas"} unidades da ${pp}`,
    "data-comemorativa": next
      ? `${next.name} está chegando (${formatDateBR(next.date).slice(0, 5)}) e montamos opções de presente lindas, como a ${pp}, já com embalagem especial`
      : `separamos opções de presente lindas, como a ${pp}, já com embalagem especial`,
    "convite-loja": `queria te convidar para conhecer as novidades pessoalmente aqui na loja${city}. A ${pp} está te esperando`,
  };
  const close: Record<keyof typeof WA_STYLES, string> = {
    elegante: "Será um prazer te atender. ✨",
    persuasivo: "Quer que eu separe a sua? É só responder com SIM. 💗",
    urgente: "Responda agora para garantir, porque o estoque é limitado. ⏳",
    amigavel: "Me conta o que achou? 😊",
    exclusivo: "Essa condição é só para quem está nesta lista. 💎",
    vip: "Como cliente VIP, você tem prioridade na reserva. 👑",
  };
  const open: Record<keyof typeof WA_STYLES, string> = {
    elegante: `Olá, [nome]. Tudo bem? Aqui é da ${store}.`,
    persuasivo: `Oi, [nome]! 💗`,
    urgente: `[nome], corre aqui! ⏰`,
    amigavel: `Oiê, [nome]! Tudo bem por aí? 😊`,
    exclusivo: `[nome], tenho algo exclusivo para você. 💎`,
    vip: `Olá, [nome], nossa cliente VIP! 👑`,
  };
  const s = req.style;
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  const v1 = `${open[s]} ${cap(core[req.purpose])}. ${close[s]}${optOut}`;
  const v2 = `${open[s]}\n\n✨ ${cap(core[req.purpose])}.\n\n${p.description ? `${p.description}\n\n` : ""}📸 Posso te mandar fotos? ${close[s]}${optOut}`;
  const v3 = `${open[s]} ${cap(core[req.purpose])}. Respondendo esta mensagem, eu já separo para você. 💗${optOut}`;
  return {
    title: `${WA_PURPOSES[req.purpose]} · estilo ${WA_STYLES[s]}`,
    variants: [
      { label: "Mensagem principal", message: v1 },
      { label: "Versão com mais detalhes", message: v2 },
      { label: "Versão curta", message: v3 },
    ],
    tips: [
      "Envie apenas para contatos que autorizaram receber mensagens (opt-in) e respeite quem pedir para sair.",
      "Troque [nome] pelo nome da cliente: mensagens personalizadas respondem muito mais.",
      "Mande uma foto ou vídeo curto do produto logo depois do texto.",
      "Melhores horários para testar: 10h às 12h e 18h às 20h. Evite mandar mais de 1 mensagem promocional por semana para o mesmo contato.",
    ],
  };
}

/* ===================== Campanhas ===================== */

const CAMPAIGN_INFO: Record<CampaignType, { label: string; offer: string; objective: string; audience: string; angle: string }> = {
  liquidacao: { label: "Liquidação", offer: "Até 40% off em peças selecionadas", objective: "Girar estoque e gerar caixa rápido", audience: "Seguidoras e clientes que buscam preço", angle: "oportunidade" },
  novidades: { label: "Novidades", offer: "Brinde surpresa nas compras da coleção nova na primeira semana", objective: "Gerar desejo e visitas para as novidades", audience: "Seguidoras engajadas e clientes recorrentes", angle: "novidade" },
  "black-friday": { label: "Black Friday", offer: "Descontos progressivos: 2 peças 15% off, 3 peças 25% off", objective: "Maximizar vendas e aumentar ticket médio", audience: "Toda a base + público local", angle: "preço" },
  natal: { label: "Natal", offer: "Kits presenteáveis com embalagem de Natal grátis", objective: "Vender presentes e aumentar o ticket", audience: "Quem procura presente para mãe, amiga, namorada e amigo secreto", angle: "presente" },
  "dia-das-maes": { label: "Dia das Mães", offer: "Kit presente + cartão escrito à mão grátis", objective: "Vender presentes de maior valor", audience: "Filhos e filhas de 18 a 45 anos procurando presente", angle: "presente" },
  "dia-dos-namorados": { label: "Dia dos Namorados", offer: "Embalagem romântica grátis + brinde acima de R$ 150", objective: "Vender presentes para namoradas", audience: "Homens e mulheres de 18 a 40 procurando presente", angle: "presente" },
  "aniversario-loja": { label: "Aniversário da loja", offer: "Desconto especial + sorteio entre quem comprar na semana", objective: "Fortalecer a marca e trazer movimento", audience: "Clientes e seguidoras", angle: "comemoração" },
  "queima-estoque": { label: "Queima de estoque", offer: "Peças selecionadas com preço único", objective: "Liberar estoque parado", audience: "Público que busca oportunidade", angle: "oportunidade" },
  relampago: { label: "Promoção relâmpago", offer: "Desconto de 24 horas em uma peça", objective: "Gerar pico de vendas e engajamento", audience: "Seguidoras ativas e lista VIP", angle: "urgência" },
  "compre-ganhe": { label: "Compre e ganhe", offer: "Compre acima de um valor e ganhe um brinde", objective: "Aumentar ticket médio", audience: "Clientes recorrentes", angle: "brinde" },
  "cliente-vip": { label: "Cliente VIP", offer: "Pré-venda exclusiva + desconto VIP", objective: "Fidelizar e reativar as melhores clientes", audience: "Clientes VIP e frequentes", angle: "exclusividade" },
  "indique-amiga": { label: "Indique uma amiga", offer: "Quem indica ganha desconto, quem é indicada também", objective: "Atrair novas clientes por indicação", audience: "Clientes satisfeitas", angle: "indicação" },
  "lancamento-colecao": { label: "Lançamento de coleção", offer: "Pré-venda com prioridade e brinde de lançamento", objective: "Gerar expectativa e vender no lançamento", audience: "Seguidoras e lista VIP", angle: "lançamento" },
};

export function campaign(ctx: BusinessContext, req: Req<"campaign">): CampaignResult {
  const info = CAMPAIGN_INFO[req.type];
  const chosen = ctx.products.filter((p) => req.productIds.includes(p.id));
  const fallback =
    req.type === "queima-estoque" || req.type === "liquidacao"
      ? ctx.products.filter((p) => p.tags.includes("parado")).slice(0, 3)
      : [...ctx.products].sort((a, b) => b.viralScore - a.viralScore).slice(0, 3);
  const prods = chosen.length ? chosen : req.productName ? [] : fallback;
  const productText = req.productName
    ? `${req.productName}${req.productDetails ? `: ${req.productDetails}` : ""}`
    : prods.length ? prods.map((p) => `${p.name} (${brl(p.price)})`).join(", ") : "Produtos selecionados da loja";
  const main = req.productName ?? prods[0]?.name ?? "nossas peças";
  const days = Math.max(1, diffDays(req.endDate, req.startDate) + 1);
  const store = ctx.settings.storeName;
  const city = ctx.settings.city;
  const name = `${info.label} ${store.split(" ").slice(0, 2).join(" ")}${req.type === "natal" ? ` ${req.startDate.slice(0, 4)}` : ""}`;
  const daily = req.budget > 0 ? req.budget / days : 0;

  const calendar: { day: string; action: string; channel: string }[] = [];
  const steps = [
    { action: `Teaser: "Vem aí ${info.label}" com close de ${main}`, channel: "Stories" },
    { action: `Lançamento da campanha: post + Reels apresentando a oferta`, channel: "Feed + Reels" },
    { action: "Mensagem para a lista VIP com acesso antecipado", channel: "WhatsApp" },
    { action: "Prova social: clientes usando / primeiros pedidos", channel: "Stories" },
    { action: "Reels mostrando 3 combinações com os produtos da campanha", channel: "Reels" },
    { action: "Lembrete de prazo: \"faltam X dias\"", channel: "Stories + WhatsApp" },
    { action: "Último dia: contagem regressiva e chamada final", channel: "Stories + Feed" },
  ];
  for (let i = 0; i < Math.min(days, 7); i++) {
    const idx = days <= 7 ? i : Math.round((i * (days - 1)) / 6);
    const step = i === Math.min(days, 7) - 1 ? steps[6] : steps[Math.min(i, 5)];
    calendar.push({ day: `${formatDateBR(addDays(req.startDate, idx)).slice(0, 5)}`, action: step.action, channel: step.channel });
  }

  return {
    name,
    plan: {
      objective: info.objective,
      strategy: `Comunicação com ângulo de ${info.angle}: aquecer no Stories, lançar com post e Reels, levar a conversa para o WhatsApp e fechar com escassez verdadeira no último dia.${
        req.budget > 0 ? ` Investimento de ${brl(req.budget)} (${brl(daily)}/dia) em anúncio de Reels com objetivo de mensagens no WhatsApp${city ? `, raio de 5 a 10 km de ${city}` : ""}.` : " Sem verba paga: foco em orgânico, WhatsApp e indicação."
      }${req.notes ? ` Observação da loja: ${req.notes}` : ""}`,
      audience: `${info.audience}. Base: ${ctx.settings.audience}`,
      product: productText,
      offer: info.offer,
      duration: `${days} dia(s): ${formatDateBR(req.startDate)} a ${formatDateBR(req.endDate)}`,
      calendar,
      instagramPost: `✨ ${info.label} na ${store}!\n\n${info.offer}. Destaque: ${main}.\n\n📅 De ${formatDateBR(req.startDate).slice(0, 5)} a ${formatDateBR(req.endDate).slice(0, 5)}\n👉 Garanta pelo WhatsApp (link na bio)\n\n${hashtags(ctx, { name: main, price: null, category: prods[0]?.category ?? "", description: "" }).slice(0, 8).join(" ")}`,
      stories: [
        `Curiosidade: "Vem aí algo especial... 👀" (enquete)`,
        `Revelação: ${info.label}: ${info.offer}`,
        `Produto: ${main} em uso, com preço`,
        "Prova social: cliente usando ou print de elogio",
        "CTA: figurinha de link para o WhatsApp \"Quero o meu\"",
      ],
      reels: `Gancho (3s): "${info.angle === "presente" ? "O presente que ela vai amar" : `${info.label} começou!`}" → cenas de ${main} em uso → detalhe da oferta na tela → CTA "Chama no WhatsApp".`,
      whatsappMessage: `Oi, [nome]! 💗 Começou a ${info.label} da ${store}: ${info.offer.toLowerCase()}. Destaque para ${main}. Quer que eu separe para você?\n\n(Se não quiser mais receber mensagens, responda SAIR.)`,
      adSuggestion:
        req.budget > 0
          ? `Anúncio de Reels de 15s com ${main}, objetivo "Mensagens (WhatsApp)", mulheres de 20 a 45 anos${city ? ` a até 10 km de ${city}` : " na sua região"}, interesses: moda, bijuterias, acessórios, presentes. Orçamento: ${brl(daily)}/dia por ${days} dias. Texto: "${info.offer}. Chame no WhatsApp e garanta o seu."`
          : `Se puder investir, teste R$ 15/dia por 5 dias em um anúncio de Reels com ${main}, objetivo "Mensagens (WhatsApp)", público local.`,
      cta: "Chame no WhatsApp e garanta o seu 📲",
      successMetrics: [
        "Vendas atribuídas à campanha (R$)",
        "Número de conversas iniciadas no WhatsApp",
        req.budget > 0 ? "ROAS (meta: acima de 3x)" : "Alcance dos Reels e Stories",
        "Ticket médio durante a campanha vs. mês anterior",
        "Novas clientes cadastradas",
      ],
    },
  };
}

/* ===================== Calendário ===================== */

export function calendarPlan(ctx: BusinessContext, req: Req<"calendar">): CalendarPlan {
  const items: CalendarPlan["items"] = [];
  const ps = ctx.products.filter((p) => p.stock > 0);
  const hours = (ctx.settings.bestHours.match(/\d{1,2}/g) ?? ["12", "19"]).map((h) => `${h.padStart(2, "0")}:00`);
  for (let i = 0; i < req.days; i++) {
    const date = addDays(req.startDate, i);
    const wd = (new Date(`${date}T12:00:00Z`).getUTCDay());
    const wp = WEEK_PLAN[wd];
    const prod = ps.length ? ps[(i + wd) % ps.length] : null;
    const pn = prod?.name ?? "produto da semana";
    const special = ctx.upcoming.find((d) => d.date === date);
    if (special) items.push({ date, time: hours[0], kind: "campanha", title: `${special.name}: ação especial do dia`, description: `Post temático de ${special.name}, Stories com kits presenteáveis e mensagem no WhatsApp.` });
    const main: Record<number, { kind: CalendarPlan["items"][number]["kind"]; title: string; description: string }> = {
      1: { kind: "post", title: `Desejo: ${pn} (produto da semana)`, description: "Carrossel com a peça sozinha, em uso e detalhe. Legenda de desejo + CTA para o WhatsApp." },
      2: { kind: "reels", title: `Reels de novidades com ${pn}`, description: "Unboxing de 15s, texto na tela \"Chegou!\", áudio em alta." },
      3: { kind: "post", title: "Prova social: cliente usando", description: "Foto/depoimento de cliente (com autorização) + repost nos Stories." },
      4: { kind: "promocao", title: `Campanha promocional: ${pn}`, description: "Post promocional com condição por tempo limitado." },
      5: { kind: "promocao", title: "Oferta do fim de semana", description: `Post de vendas + mensagem no WhatsApp para a lista que autorizou, com ${pn}.` },
      6: { kind: "story", title: "Stories: produtos + convite para a loja", description: "Sequência de 5 Stories mostrando vitrine e chamando para visitar." },
      0: { kind: "post", title: "Relacionamento + spoiler das novidades", description: "Pergunta para a audiência e prévia do que chega na semana." },
    };
    const m = main[wd];
    items.push({ date, time: hours[0], kind: m.kind, title: m.title, description: m.description });
    items.push({ date, time: hours[1] ?? "19:00", kind: "story", title: `Stories do dia: ${wp.theme.toLowerCase()}`, description: "5 stories: curiosidade, produto, benefício, prova social, CTA para WhatsApp." });
    if (wd === 5) items.push({ date, time: "10:00", kind: "whatsapp", title: "WhatsApp: oferta do fim de semana", description: "Mensagem para clientes com opt-in, segmentada por VIP e recentes." });
    if (wd === 2 && ctx.last30.roas !== null) items.push({ date, time: "09:00", kind: "anuncio", title: "Revisar anúncios ativos", description: "Pausar o que estiver abaixo de 1,5x de ROAS e aumentar 20% o que estiver acima de 3x." });
  }
  return { items };
}

/* ===================== Consultoria rápida ===================== */

export function advice(ctx: BusinessContext, topic: import("./schemas").AdviceTopic): import("./schemas").Advice {
  const brief = dailyBrief(ctx);
  const top = productForDay(ctx);
  const stalled = ctx.products.filter((p) => p.tags.includes("parado"));
  const highMargin = ctx.products.filter((p) => p.tags.includes("alta-margem")).sort((a, b) => (b.margin ?? 0) - (a.margin ?? 0));
  const next = ctx.upcoming[0];
  const kits = suggestKits(ctx.products);
  const inactive = ctx.contacts.bySegment.inativo ?? 0;
  const vip = ctx.contacts.bySegment.vip ?? 0;
  const city = ctx.settings.city || "sua cidade";
  const t = ctx.last30;
  const noData = "Sem métricas registradas, a recomendação usa catálogo, calendário e boas práticas do varejo de acessórios.";

  switch (topic) {
    case "postar-hoje":
      return { title: "O que postar hoje", summary: `${brief.post.format}: ${brief.post.title}.`, actions: [brief.post.description, ...brief.story.steps.slice(0, 2), `Publique às ${bestTime(ctx)} e responda os comentários na primeira hora.`], why: `${WEEKDAYS[ctx.weekday]} é dia de ${WEEK_PLAN[ctx.weekday].theme.toLowerCase()} no calendário estratégico da loja, que alterna desejo, novidade, prova social e oferta ao longo da semana.` };
    case "produto-divulgar":
      return top
        ? { title: "Qual produto divulgar", summary: `${top.name}${top.price ? ` (${brl(top.price)})` : ""}.`, actions: [productRecommendation(top), `Faça foto em fundo claro e um vídeo de 10s em uso.`, "Use nos Stories com enquete e CTA para WhatsApp.", "Envie para clientes VIP com opt-in antes de postar no feed."], why: `Sinais do produto: ${top.tags.join(", ") || "estável"}. Pontuação de viralização ${top.viralScore}/100.` }
        : { title: "Qual produto divulgar", summary: "Cadastre seus produtos para receber esta recomendação.", actions: ["Vá em Produtos e cadastre os 10 itens mais importantes com preço, custo e estoque."], why: "Sem catálogo não há como comparar margem, estoque e potencial." };
    case "campanha-criar":
      return { title: "Qual campanha criar", summary: next ? `Campanha de ${next.name}, que acontece em ${next.daysLeft} dias.` : stalled.length ? "Queima de estoque com os produtos parados." : "Campanha de Novidades com o produto da semana.", actions: [next ? `Montar kits presenteáveis${kits[0] ? ` (ex.: ${kits[0].products.map((p) => p.name).join(" + ")} por ${brl(kits[0].suggestedPrice)})` : ""}.` : "Escolher 3 produtos-âncora.", "Criar a campanha com IA na Central de Campanhas.", "Aquecer 3 dias antes nos Stories.", "Avisar primeiro a lista VIP no WhatsApp."], why: next ? "Datas comemorativas concentram a intenção de compra de presentes, o ponto forte de uma loja de acessórios." : "Girar estoque parado libera caixa para novidades." };
    case "promocao":
      return stalled.length
        ? { title: "Qual promoção realizar", summary: `Promoção relâmpago ou kit com ${stalled.slice(0, 2).map((p) => p.name).join(" e ")}.`, actions: [`Monte um kit combinando produto parado com um campeão de vendas.`, "Validade curta (48h) para criar urgência verdadeira.", "Divulgue nos Stories com contagem regressiva.", "Mande para clientes com opt-in que compraram a mesma categoria."], why: `${stalled.length} produto(s) estão há mais de 45 dias no estoque com venda baixa.` }
        : { title: "Qual promoção realizar", summary: "Compre e ganhe: acima de um valor, brinde de baixo custo.", actions: ["Defina o valor mínimo ~20% acima do ticket médio atual.", `Use um item de alta margem como brinde${highMargin[0] ? ` (ex.: ${highMargin[0].name})` : ""}.`, "Divulgue no feed + WhatsApp."], why: "Aumenta o ticket médio sem dar desconto direto." };
    case "publico":
      return { title: "Qual público atingir", summary: `Mulheres de 20 a 45 anos em até 10 km de ${city}, interessadas em moda, bijuterias e presentes.`, actions: ["Anúncios: público local + interesses de moda e acessórios.", "Orgânico: clientes que já compraram (lista VIP) e seguidoras engajadas.", next ? `Para ${next.name}: incluir quem compra presente (homens e mulheres de 18 a 50).` : "Teste também o público de amigas das clientes (campanha Indique uma Amiga).", "Revise após 7 dias qual público trouxe mais conversas no WhatsApp."], why: `Perfil cadastrado: ${ctx.settings.audience}.` };
    case "horario":
      return { title: "Qual horário testar", summary: `Teste ${bestTime(ctx)} para posts e 10h–12h para WhatsApp.`, actions: ["Semana 1: poste sempre às 12h. Semana 2: às 19h.", "Compare visualizações nas primeiras 2 horas.", "Stories: espalhe ao longo do dia (manhã, almoço e noite).", "Registre os resultados diariamente no dashboard."], why: "Horário de almoço e início da noite costumam concentrar o uso do celular; o teste em semanas separadas evita conclusões por acaso." };
    case "aumentar-vendas":
      return { title: "Como aumentar as vendas", summary: "Mais conversas no WhatsApp + oferta clara + acompanhamento.", actions: ["Todo post e Story com CTA para WhatsApp.", "Responder em até 15 minutos no horário comercial.", kits[0] ? `Oferecer kit: ${kits[0].products.map((p) => p.name).join(" + ")}.` : "Oferecer kits para aumentar o ticket.", "Seguir quem perguntou e não comprou em 24h (mensagem de recuperação).", "Uma campanha ativa por vez, com prazo."], why: t.leads ? `Hoje ${t.conversion !== null ? pct(t.conversion) : "uma parte"} dos contatos vira pedido; cada ponto a mais é venda direta.` : noData };
    case "novos-clientes":
      return { title: "Como atrair novos clientes", summary: "Reels de alcance + anúncio local + indicação.", actions: ["3 Reels por semana (produtos em uso, tendências).", `Anúncio local R$ 15–20/dia com ${highMargin[0]?.name ?? "um produto de margem alta"}.`, "Campanha Indique uma Amiga (as duas ganham).", "Parcerias com salões e lojas de roupa vizinhas.", "Cadastrar todo novo contato com consentimento para WhatsApp."], why: "Produtos de margem alta pagam o custo de aquisição; indicação traz clientes mais baratas e confiáveis." };
    case "recuperar-clientes":
      return { title: "Como recuperar clientes inativas", summary: inactive ? `Você tem ${inactive} cliente(s) inativa(s) com consentimento para receber mensagem.` : "Marque no cadastro quem não compra há mais de 60 dias.", actions: ["Mensagem pessoal de \"sentimos sua falta\" com novidade (sem desconto logo de cara).", "Se não responder em 5 dias: cupom de volta válido por 7 dias.", "Mostrar peças da mesma categoria que ela já comprou.", "Respeitar quem pedir para sair."], why: "Reativar uma cliente custa muito menos que conquistar uma nova." };
    case "movimento-loja":
      return { title: "Como aumentar o movimento da loja física", summary: "Dar motivo para ir até a loja: experimentar, retirar e ganhar.", actions: ["Stories de sábado mostrando a vitrine e o endereço.", "\"Reserve pelo WhatsApp e retire na loja\" com brinde na retirada.", "Evento de novidades (fim de tarde, com café).", `Anúncio de alcance em raio de 3–5 km de ${city}.`], why: "Acessório é compra de experimentar; quem vai à loja tende a levar mais de uma peça." };
    case "vender-whatsapp":
      return { title: "Como vender mais pelo WhatsApp", summary: "Lista com consentimento, catálogo organizado e mensagens segmentadas.", actions: [`Hoje você tem ${ctx.contacts.optIn} contato(s) com consentimento; meta: dobrar em 30 dias.`, "Catálogo do WhatsApp Business atualizado com fotos e preços.", "1 mensagem por semana por segmento (VIP, recentes, inativas).", "Etiquetas: novo, interessado, cliente, VIP.", "Sempre oferecer a opção de parar de receber."], why: vip ? `${vip} cliente(s) VIP respondem melhor a acesso antecipado e exclusividade.` : "Mensagem segmentada converte mais e gera menos bloqueios." };
    case "melhorar-instagram":
      return { title: "Como melhorar o Instagram", summary: "Constância, Reels e prova social.", actions: ["1 post por dia + 5 Stories diários.", "3 Reels por semana com gancho nos 3 primeiros segundos.", "Destaques organizados: Novidades, Brincos, Colares, Presentes, Clientes, Como comprar.", "Bio com cidade, entrega e link direto para o WhatsApp.", "Repostar clientes usando os produtos (com autorização)."], why: t.engagementRate !== null ? `Engajamento atual: ${pct(t.engagementRate)} das visualizações.` : noData };
  }
}

/* ===================== Estúdio Criativo ===================== */

export function studio(ctx: BusinessContext, req: Req<"studio">): import("./schemas").StudioPack {
  const p: ProductLike = { name: req.productName, price: req.price ?? null, category: "acessório", description: req.description ?? "" };
  const obj = req.objective?.trim() || "vender mais";
  const aud = req.audience?.trim() || ctx.settings.audience;
  const store = ctx.settings.storeName;
  const pt = priceText(p);
  const feed = instagramFeed(ctx, { action: "instagram-feed", type: "desejo", productName: req.productName, details: req.description });
  const reels = instagramReels(ctx, { action: "instagram-reels", type: "produtos", productName: req.productName, details: req.description });
  const stories = instagramStories(ctx, { action: "instagram-stories", productName: req.productName, details: req.description });
  const city = ctx.settings.city;
  return {
    title: `Pacote criativo: ${p.name}`,
    campaignIdea: `"${p.name}: o detalhe que faltava". Campanha de 7 dias com foco em ${obj}, mostrando a peça em 3 ocasiões (dia a dia, trabalho e noite), prova social de clientes e chamada para reservar pelo WhatsApp. Público: ${aud}.`,
    promoText: `${p.name}${pt}\\nElegância nos detalhes ✨ Reserve pelo WhatsApp`.replace("\\n", "\n"),
    caption: feed.caption,
    hashtags: feed.hashtags,
    stories: stories.stories.map((s) => `${s.goal}: ${s.text} (${s.visual}; ${s.interaction})`),
    reels: { hook: reels.hook, scenes: reels.scenes.map((s) => `${s.scene} · texto: "${s.screenText}" (${s.seconds}s)`), audio: reels.audio, cta: reels.cta },
    ad: {
      format: "Reels/Stories 9:16 de 15 segundos (e versão carrossel para o feed)",
      headline: `${p.name}${pt}`,
      primaryText: `${p.description ? p.description + " " : ""}Pronta entrega na ${store}${city ? ` em ${city}` : ""}. Chame no WhatsApp e garanta a sua. 💗`,
      cta: "Enviar mensagem",
      audience: `Mulheres de 20 a 45 anos${city ? ` a até 10 km de ${city}` : " na sua região"}, interesses: moda feminina, bijuterias, acessórios, presentes`,
    },
    whatsapp: `Oi, [nome]! ✨ Acabou de chegar na ${store}: ${p.name}${pt}. ${p.description ? p.description + " " : ""}Quer que eu te mande fotos ou separe uma para você?\n\n(Se não quiser mais receber nossas mensagens, responda SAIR.)`,
    visualComposition: `Fundo liso rosa blush ou champagne (cartolina ou tecido), luz natural lateral perto de uma janela, ${p.name} no centro com um pequeno apoio (pires de cerâmica, flor seca ou caixinha da loja). Foto 4:5 para o feed, com espaço livre em cima para o texto; segunda foto com a peça em uso (mão, orelha ou colo) e terceira em close no acabamento.`,
    imagePrompt: `Luxury product photography of ${p.name} (women's fashion accessory), centered on a soft blush pink and champagne background, natural window light from the left, subtle shadows, small ceramic dish and dried flowers as props, shallow depth of field, elegant minimalist editorial style, 4:5 aspect ratio, high detail on metal and texture, no text`,
    videoSuggestion: `Vídeo de 20s: (1) mão abrindo a caixinha da ${store} em câmera lenta; (2) close da peça girando na luz; (3) peça em uso em transição do look de dia para o de noite; (4) tela final com preço e "Reserve pelo WhatsApp". Trilha elegante tipo lounge suave.`,
    photoNotes: req.image ? "Foto recebida. A análise automática da imagem precisa da IA conectada (Claude); por enquanto, siga a composição sugerida." : "",
  };
}

/* ===================== Relatório inteligente ===================== */

export function smartReport(ctx: BusinessContext, period: import("./schemas").ReportPeriod): import("./schemas").SmartReport {
  const len = period === "diario" ? 1 : period === "semanal" ? 7 : 30;
  const end = ctx.today;
  const start = addDays(end, -(len - 1));
  const pStart = addDays(start, -len), pEnd = addDays(start, -1);
  const inR = (d: string, a: string, b: string) => d >= a && d <= b;
  const ms = ctx.raw.metrics.filter((m) => inR(m.date, start, end));
  const prev = ctx.raw.metrics.filter((m) => inR(m.date, pStart, pEnd));
  const sum = (l: typeof ms, k: "revenue" | "orders" | "igViews" | "whatsappClicks" | "adSpend" | "leads") => l.reduce((a, m) => a + m[k], 0);
  const rev = sum(ms, "revenue"), prevRev = sum(prev, "revenue");
  const sim = ms.some((m) => m.source === "simulado");
  const label = period === "diario" ? "hoje" : period === "semanal" ? "nos últimos 7 dias" : "nos últimos 30 dias";
  const worked: string[] = [], notWorked: string[] = [], opps: string[] = [];

  let summary: string;
  if (!ms.length) {
    summary = `Não há resultados registrados ${label}. Sem números, não dá para dizer o que funcionou. Registre as vendas e as visualizações no dashboard (leva 2 minutos por dia).`;
  } else {
    const diff = prevRev > 0 ? (rev - prevRev) / prevRev : null;
    summary = `${label.charAt(0).toUpperCase() + label.slice(1)} o marketing trouxe ${brl(rev)} em ${sum(ms, "orders")} pedidos${diff !== null ? `, ${diff >= 0 ? "mais" : "menos"} ${pct(Math.abs(diff))} que no período anterior` : ""}. O Instagram teve ${sum(ms, "igViews").toLocaleString("pt-BR")} visualizações e o WhatsApp recebeu ${sum(ms, "whatsappClicks")} cliques.${sum(ms, "adSpend") > 0 ? ` Para cada R$ 1 colocado em anúncio, voltaram ${brl(rev / sum(ms, "adSpend"))} em vendas.` : ""}${sim ? " Atenção: parte destes números é SIMULADA (exemplo), não resultado real." : ""}`;
    if (diff !== null && diff > 0.05) worked.push(`As vendas subiram ${pct(diff)} em relação ao período anterior.`);
    if (diff !== null && diff < -0.05) notWorked.push(`As vendas caíram ${pct(Math.abs(diff))} em relação ao período anterior.`);
    const best = [...ms].sort((a, b) => b.revenue - a.revenue)[0];
    if (best && len > 1) worked.push(`Melhor dia: ${WEEKDAYS[new Date(best.date + "T12:00:00Z").getUTCDay()]} (${formatDateBR(best.date)}), com ${brl(best.revenue)}.`);
  }

  const content = ctx.raw.calendar.filter((c) => inR(c.date, start, end) && (c.status === "publicado" || c.status === "analisado"));
  const measured = content.filter((c) => (c.resultViews ?? 0) > 0);
  if (measured.length) {
    const avg = measured.reduce((a, c) => a + c.resultViews, 0) / measured.length;
    const sorted = [...measured].sort((a, b) => b.resultViews + b.resultSales * 500 - (a.resultViews + a.resultSales * 500));
    sorted.slice(0, 2).forEach((c) => worked.push(`Conteúdo "${c.title}": ${c.resultViews.toLocaleString("pt-BR")} visualizações${c.resultSales ? ` e ${c.resultSales} venda(s)` : ""}.`));
    sorted.filter((c) => c.resultViews < avg * 0.6).slice(0, 2).forEach((c) => notWorked.push(`Conteúdo "${c.title}" ficou abaixo da média (${c.resultViews.toLocaleString("pt-BR")} visualizações contra ${Math.round(avg).toLocaleString("pt-BR")}).`));
    const kinds = new Map<string, number[]>();
    measured.forEach((c) => kinds.set(c.kind, [...(kinds.get(c.kind) ?? []), c.resultViews]));
    const bestKind = [...kinds.entries()].map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length] as const).sort((a, b) => b[1] - a[1])[0];
    if (bestKind && kinds.size > 1) opps.push(`O formato que mais rendeu foi "${bestKind[0]}". Faça mais dele no próximo período.`);
  } else if (content.length) {
    opps.push(`${content.length} conteúdo(s) foram publicados, mas sem resultado registrado. No calendário, anote as visualizações e as vendas de cada um para saber o que funciona.`);
  } else {
    notWorked.push(`Nenhum conteúdo foi marcado como publicado no calendário ${label}.`);
  }

  ctx.raw.campaigns.filter((c) => c.startDate <= end && c.endDate >= start).forEach((c) => {
    const r = c.spend > 0 ? c.revenue / c.spend : null;
    if (r !== null && r >= 3) worked.push(`Campanha "${c.name}": cada R$ 1 investido voltou ${brl(r)}.`);
    else if (r !== null && r < 1.5) notWorked.push(`Campanha "${c.name}" está gastando muito para o que vende (${brl(r)} para cada R$ 1).`);
    else if (c.status === "ativa" && c.revenue === 0) notWorked.push(`Campanha "${c.name}" ativa sem vendas registradas.`);
  });
  const top = ctx.products.filter((p) => p.tags.includes("mais-vendido")).slice(0, 2);
  top.forEach((p) => worked.push(`Produto campeão: ${p.name} (${p.unitsSold} vendidos).`));
  const stalled = ctx.products.filter((p) => p.tags.includes("parado"));
  if (stalled.length) notWorked.push(`${stalled.length} produto(s) parado(s) no estoque, como ${stalled.slice(0, 2).map((p) => p.name).join(" e ")}.`);
  if (stalled.length) opps.push("Montar um kit com produtos parados e um campeão de vendas.");
  ctx.upcoming.slice(0, 1).forEach((d) => opps.push(`${d.name} em ${d.daysLeft} dias: comece a divulgar presentes agora.`));
  const inactive = ctx.raw.contacts.filter((c) => c.segment === "inativo" && c.optIn && !c.optOut).length;
  if (inactive) opps.push(`${inactive} cliente(s) inativa(s) com autorização para receber mensagem: vale uma ação de reconquista.`);

  const actions = [
    !ms.length ? "Registrar os resultados de todo dia no dashboard." : null,
    stalled.length ? `Criar promoção ou kit para ${stalled[0].name}.` : null,
    ctx.upcoming[0] ? `Criar a campanha de ${ctx.upcoming[0].name} na Central de Campanhas.` : null,
    inactive ? "Enviar mensagem de reconquista para as clientes inativas (quem autorizou)." : null,
    "Planejar a próxima semana no calendário com 1 post e 5 Stories por dia.",
    measured.length ? "Repetir o formato de conteúdo que mais rendeu." : "Anotar visualizações e vendas dos conteúdos publicados.",
  ].filter(Boolean) as string[];

  return {
    title: `${period === "diario" ? "Relatório diário" : period === "semanal" ? "Relatório semanal" : "Relatório mensal"} · ${formatDateBR(start)}${len > 1 ? ` a ${formatDateBR(end)}` : ""}`,
    summary,
    worked: worked.length ? worked : ["Ainda não há dados suficientes para apontar o que funcionou."],
    notWorked: notWorked.length ? notWorked : ["Nada abaixo do esperado nos dados registrados."],
    opportunities: opps.length ? opps : ["Manter a constância e registrar resultados para a próxima análise."],
    actions: actions.slice(0, 5),
  };
}

/* ===================== Plano do CRM ===================== */

export function crmPlan(ctx: BusinessContext): import("./schemas").CrmPlan {
  const store = ctx.settings.storeName;
  const sair = "\n\n(Se não quiser mais receber nossas mensagens, responda SAIR.)";
  const by = (s: string) => ctx.raw.contacts.filter((c) => (c.stage ?? "lead-novo") === s).length;
  const next = ctx.upcoming[0];
  const top = ctx.products.find((p) => p.tags.includes("novo")) ?? ctx.products[0];
  const prod = top ? `${top.name} (${brl(top.price)})` : "as novidades da semana";
  return {
    groups: [
      { stage: "Lead novo", count: by("lead-novo"), action: "Boas-vindas com catálogo e pedido de autorização para enviar novidades.", message: `Oi, [nome]! Que bom ter você por aqui 💗 Sou da ${store}. Posso te mandar nosso catálogo com as novidades da semana?${sair}` },
      { stage: "Interessado", count: by("interessado"), action: "Retomar o produto que ela viu, com foto em uso e oferta de reserva (até 48h).", message: `Oi, [nome]! Lembrei de você: aquela peça que você gostou ainda está disponível ✨ Quer que eu separe para você até amanhã?${sair}` },
      { stage: "Cliente", count: by("cliente"), action: "Sugerir peças que combinam com a última compra e convidar para a lista VIP.", message: `Oi, [nome]! Separei umas peças que combinam muito com o que você levou da última vez 😍 Destaque: ${prod}. Quer ver as fotos?${sair}` },
      { stage: "Cliente VIP", count: by("vip"), action: `Acesso antecipado${next ? ` à campanha de ${next.name}` : " às novidades"} + mimo exclusivo.`, message: `[nome], como cliente VIP você vê primeiro 👑 ${next ? `Nossa seleção de ${next.name}` : "As novidades"} já chegou${next ? "" : ""}, e reservei um mimo para a sua próxima compra. Posso te mostrar?${sair}` },
      { stage: "Cliente inativo", count: by("inativo"), action: "Reconquista em 2 etapas: novidade primeiro; sem resposta em 5 dias, cupom de volta por 7 dias.", message: `Oi, [nome]! Aqui é da ${store} 💗 Sentimos sua falta! Chegaram peças lindas e lembrei de você. Quer dar uma olhadinha?${sair}` },
    ],
  };
}

/* ===================== Plano de anúncio (Meta Ads) ===================== */

export function adPlan(ctx: BusinessContext, req: Req<"ad-plan">): import("./schemas").AdPlanResult {
  const p = resolveProduct(ctx, req, (x) => (x.margin ?? 0) * 100 + x.viralScore);
  const store = ctx.settings.storeName;
  const city = ctx.settings.city;
  const pt = priceText(p);
  const daily = req.dailyBudget ?? (req.objective === "alcance-local" ? 15 : req.objective === "reconhecimento" ? 10 : 20);
  const days = req.days ?? 7;
  const viaWa = req.objective === "mensagens-whatsapp" || req.placements.includes("whatsapp");
  const video = req.placements.includes("reels") || req.placements.includes("stories");
  const OBJ: Record<string, string> = {
    vendas: "Vendas (otimizado para conversas, já que a venda acontece no WhatsApp e na loja)",
    "mensagens-whatsapp": "Engajamento → Mensagens, com destino WhatsApp: cada clique abre uma conversa com a loja",
    trafego: "Tráfego para o perfil do Instagram, para ganhar visitas e seguidores interessados",
    "alcance-local": "Reconhecimento → Alcance, limitado a poucos km da loja, para aumentar o movimento físico",
    reconhecimento: "Reconhecimento → Alcance, para que mais mulheres da região conheçam a marca",
    engajamento: "Engajamento com a publicação, para turbinar um conteúdo que já está indo bem",
  };
  const radius = req.objective === "alcance-local" ? "3 a 5 km" : "10 a 15 km";
  const interests = ["Moda feminina", "Bijuterias", "Acessórios de moda", "Compras", "Presentes"];
  if (/brinco|colar|anel|pulseira/i.test(`${p.category} ${p.name}`)) interests.push("Joias");
  if (/bolsa/i.test(`${p.category} ${p.name}`)) interests.push("Bolsas");
  if (ctx.upcoming[0]) interests.push(`Presentes para ${ctx.upcoming[0].name}`);
  return {
    name: `${AD_NAME[req.objective] ?? "Anúncio"} · ${p.name}`.slice(0, 120),
    plan: {
      objective: OBJ[req.objective],
      audience: `Mulheres que gostam de moda e acessórios, com bom poder de compra para peças${pt ? ` na faixa de${pt.replace(" por", "")}` : " da loja"}. Exclua quem já segue o perfil quando o objetivo for atrair clientes novas.`,
      region: city ? `${city}, raio de ${radius} a partir da loja` : `Cidade da loja, raio de ${radius} (informe a cidade em Configurações)`,
      ageRange: req.objective === "alcance-local" ? "20 a 55 anos" : "20 a 45 anos",
      interests: [...new Set(interests)].slice(0, 7),
      creative: video
        ? `Vídeo vertical 9:16 de 10 a 15 s: 1) close de ${p.name} na luz natural, 2) peça em uso num look do dia a dia, 3) tela final com preço e "Chame no WhatsApp". Legenda grande na tela nos primeiros 2 segundos.`
        : `Carrossel de 3 fotos 4:5: ${p.name} no fundo claro, peça em uso e detalhe do acabamento. Texto curto na primeira foto${pt ? ` com o preço` : ""}.`,
      primaryText: `${p.description ? p.description + ". " : ""}${p.name}${pt} na ${store}${city ? `, em ${city}` : ""}. ${viaWa ? "Toque no botão e fale com a gente pelo WhatsApp: separamos a sua." : "Venha conhecer ou chame no direct."} ✨`,
      headline: `${p.name}${pt}`.slice(0, 60),
      cta: viaWa ? "Enviar mensagem" : req.objective === "trafego" ? "Ver perfil" : req.objective === "alcance-local" ? "Como chegar" : "Saiba mais",
      dailyBudget: daily,
      durationDays: days,
      testStrategy: `Suba 2 criativos (vídeo e foto) no mesmo conjunto, com ${brl(daily)} por dia. Depois de 3 dias, desligue o que tiver custo por ${viaWa ? "conversa" : "resultado"} mais alto e mantenha o melhor. Não mexa no público nos primeiros 3 dias.`,
      successMetric: viaWa ? `Custo por conversa abaixo de R$ 5 e pelo menos 1 venda a cada 10 conversas` : req.objective === "trafego" ? "Custo por visita ao perfil abaixo de R$ 0,50" : "Alcance de pelo menos 1.000 pessoas da região por R$ 10 investidos",
    },
  };
}
const AD_NAME: Record<string, string> = { vendas: "Vendas", "mensagens-whatsapp": "WhatsApp", trafego: "Tráfego", "alcance-local": "Alcance local", reconhecimento: "Marca", engajamento: "Engajamento" };
