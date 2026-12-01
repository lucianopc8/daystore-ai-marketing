import type { CalendarItem, Contact, Metric, Product } from "@/lib/schemas";
import { totals } from "@/lib/metrics";
import { rfmGroup } from "@/lib/analytics";

export type Strategy = {
  id: string;
  name: string;
  objective: string;
  how: string[];
  cost: "Sem custo" | "Baixo" | "Médio";
  difficulty: "Fácil" | "Média" | "Difícil";
  expected: string;
  timeframe: string;
  kpi: string;
};

/** Biblioteca de estratégias de crescimento. "Resultado esperado" é qualitativo: não é promessa. */
export const STRATEGIES: Strategy[] = [
  { id: "ticket", name: "Aumentar o ticket médio", objective: "Fazer cada cliente levar mais de uma peça por compra.",
    how: ["Montar kits prontos (colar + brinco, mix de anéis) com preço levemente menor que separado.", "Na hora do pagamento, sugerir uma peça que combine (\"esse brinco fecha o look\").", "Embalagem de presente grátis acima de um valor (ex.: R$ 150)."],
    cost: "Baixo", difficulty: "Fácil", expected: "Mais peças por pedido sem precisar de clientes novos.", timeframe: "2 a 4 semanas", kpi: "Ticket médio (vendas ÷ pedidos)" },
  { id: "frequencia", name: "Aumentar a frequência de compra", objective: "Trazer quem já comprou de volta mais vezes.",
    how: ["Lançar novidades em dia fixo da semana (ex.: \"Quinta da novidade\").", "Avisar pelo WhatsApp (só quem consentiu) quando chegar peça do estilo da cliente.", "Cartão fidelidade: na 5ª compra, um mimo."],
    cost: "Baixo", difficulty: "Fácil", expected: "Clientes voltando em menos tempo.", timeframe: "1 a 2 meses", kpi: "Compras por cliente no mês" },
  { id: "novos", name: "Atrair clientes novos", objective: "Chegar em mulheres da região que ainda não conhecem a loja.",
    how: ["Reels mostrando peças no corpo (look do dia) com a localização marcada.", "Anúncio de alcance local (raio de 3–5 km) com orçamento pequeno e 2 criativos.", "Parcerias com salões, estúdios de unha e lojas de roupa vizinhas."],
    cost: "Médio", difficulty: "Média", expected: "Mais pessoas novas chegando no WhatsApp e na loja.", timeframe: "2 a 6 semanas", kpi: "Clientes novos por semana" },
  { id: "fidelizar", name: "Fidelizar clientes", objective: "Transformar compradoras em fãs da loja.",
    how: ["Grupo ou lista VIP (com consentimento) com pré-venda de novidades.", "Mensagem de agradecimento personalizada após a compra.", "Lembrar aniversário da cliente com um cupom."],
    cost: "Baixo", difficulty: "Fácil", expected: "Mais clientes no estágio VIP e recompra.", timeframe: "1 a 3 meses", kpi: "% de clientes com 2+ compras" },
  { id: "desejo", name: "Gerar desejo", objective: "Fazer as peças parecerem especiais e desejadas.",
    how: ["Fotos com luz natural e fundo limpo; vídeos curtos mostrando brilho e caimento.", "Contar a história da peça (material, como usar, para qual ocasião).", "Mostrar clientes reais usando (com autorização)."],
    cost: "Sem custo", difficulty: "Média", expected: "Mais salvamentos, compartilhamentos e perguntas de preço.", timeframe: "2 a 4 semanas", kpi: "Taxa de engajamento e salvamentos" },
  { id: "escassez", name: "Escassez verdadeira", objective: "Acelerar a decisão quando a quantidade é realmente limitada.",
    how: ["Só use quando for verdade: \"últimas 3 unidades\", \"peça única\", \"coleção que não vai repor\".", "Mostre o estoque real nos stories e atualize quando vender.", "Nunca invente prazo ou quantidade."],
    cost: "Sem custo", difficulty: "Fácil", expected: "Decisão de compra mais rápida em peças limitadas.", timeframe: "Imediato", kpi: "Tempo até esgotar as peças limitadas" },
  { id: "indicacao", name: "Programa de indicação", objective: "Clientes satisfeitas trazendo amigas.",
    how: ["\"Indique uma amiga\": quem indica e quem é indicada ganham um mimo na compra.", "Cartãozinho de indicação dentro da embalagem.", "Registrar a origem \"indicação\" nas métricas."],
    cost: "Baixo", difficulty: "Fácil", expected: "Clientes novos que já chegam confiando na loja.", timeframe: "1 a 2 meses", kpi: "Vendas com origem indicação" },
  { id: "recuperar", name: "Recuperar clientes inativas", objective: "Reativar quem não compra há mais de 90 dias.",
    how: ["Mensagem pessoal pelo WhatsApp (só com consentimento e com opção de sair).", "Mostrar novidades parecidas com o que ela já comprou.", "Condição especial com prazo real e curto."],
    cost: "Sem custo", difficulty: "Fácil", expected: "Parte das inativas volta a comprar.", timeframe: "1 a 3 semanas", kpi: "Inativas que voltaram a comprar" },
  { id: "conversao", name: "Melhorar a conversão", objective: "Transformar mais conversas em vendas.",
    how: ["Responder o WhatsApp em até 15 minutos no horário comercial.", "Ter respostas prontas com foto, preço e formas de pagamento.", "Fazer o follow-up no dia seguinte com quem perguntou e não comprou."],
    cost: "Sem custo", difficulty: "Média", expected: "Mais pedidos com a mesma quantidade de conversas.", timeframe: "1 a 2 semanas", kpi: "Conversão (pedidos ÷ conversas)" },
  { id: "whatsapp", name: "Vender mais pelo WhatsApp", objective: "Fazer do WhatsApp um canal de vendas organizado.",
    how: ["Catálogo do WhatsApp Business atualizado com fotos e preços.", "Status do WhatsApp com novidades todo dia.", "Listas de transmissão segmentadas (só quem consentiu), no máximo 1–2 por semana."],
    cost: "Sem custo", difficulty: "Fácil", expected: "Mais pedidos vindos do WhatsApp.", timeframe: "2 a 4 semanas", kpi: "Pedidos com origem WhatsApp" },
  { id: "fluxo", name: "Levar mais gente para a loja física", objective: "Aumentar a visita presencial.",
    how: ["Post e stories com \"venha provar\" e o endereço/localização.", "Evento pequeno na loja (ex.: tarde de novidades com café).", "Vitrine renovada toda semana e mostrada no Instagram."],
    cost: "Baixo", difficulty: "Média", expected: "Mais visitas e vendas na loja.", timeframe: "2 a 4 semanas", kpi: "Vendas com origem loja física" },
];

export type Recommendation = { id: string; reason: string };

/** Marca as estratégias mais indicadas com base nos dados registrados (explica o porquê). */
export function recommendStrategies(d: { metrics: Metric[]; contacts: Contact[]; products: Product[]; calendar: CalendarItem[]; today: string }): Recommendation[] {
  const out: Recommendation[] = [];
  const t = totals(d.metrics);
  const groups = d.contacts.map((c) => rfmGroup(c, d.today));
  const lost = groups.filter((g) => g === "perdidas" || g === "em-risco").length;
  const buyers = d.contacts.filter((c) => c.purchases > 0);
  const repeat = buyers.filter((c) => c.purchases >= 2).length;
  if (lost >= 3) out.push({ id: "recuperar", reason: `${lost} clientes estão inativas ou em risco.` });
  if (t.ticket !== null && t.ticket < 120) out.push({ id: "ticket", reason: `Ticket médio de R$ ${t.ticket.toFixed(0)} no período registrado.` });
  if (t.conversion !== null && t.conversion < 0.2 && t.leads >= 10) out.push({ id: "conversao", reason: `Só ${Math.round(t.conversion * 100)}% das conversas viraram pedido.` });
  if (buyers.length >= 5 && repeat / buyers.length < 0.3) out.push({ id: "fidelizar", reason: `Só ${Math.round((repeat / buyers.length) * 100)}% das clientes compraram mais de uma vez.` });
  if (t.engagementRate !== null && t.engagementRate < 0.03 && t.igViews > 0) out.push({ id: "desejo", reason: "Engajamento abaixo de 3% das visualizações." });
  const lowStock = d.products.filter((p) => p.status === "ativo" && p.stock > 0 && p.stock <= 3).length;
  if (lowStock) out.push({ id: "escassez", reason: `${lowStock} produto(s) com 3 unidades ou menos (escassez real).` });
  if (t.days > 0 && t.newCustomers / Math.max(1, t.days) < 0.5) out.push({ id: "novos", reason: "Poucos clientes novos por dia no período registrado." });
  if (t.days > 0 && t.whatsappClicks === 0) out.push({ id: "whatsapp", reason: "Nenhum clique no WhatsApp registrado no período." });
  if (!d.metrics.length && !d.contacts.length) out.push({ id: "novos", reason: "Ainda não há dados: comece atraindo as primeiras clientes e registrando os números." });
  return out.filter((r, i) => out.findIndex((x) => x.id === r.id) === i).slice(0, 4);
}
