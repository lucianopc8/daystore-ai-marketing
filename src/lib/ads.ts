/**
 * Simulador de orçamento de anúncios. Os resultados são PROJEÇÕES com premissas editáveis,
 * nunca garantias. As premissas padrão são referências conservadoras para varejo local de moda;
 * substitua pelos números reais das suas campanhas assim que tiver histórico.
 */
export type Scenario = "conservador" | "esperado" | "otimista";
export type Assumptions = Record<Scenario, { cpm: number; costPerConversation: number; conversionRate: number }>;

export const DEFAULT_ASSUMPTIONS: Assumptions = {
  conservador: { cpm: 18, costPerConversation: 8, conversionRate: 0.06 },
  esperado: { cpm: 12, costPerConversation: 4.5, conversionRate: 0.1 },
  otimista: { cpm: 8, costPerConversation: 2.5, conversionRate: 0.15 },
};

export function simulate(daily: number, days: number, ticket: number, a: Assumptions = DEFAULT_ASSUMPTIONS) {
  const total = Math.max(0, daily) * Math.max(0, Math.floor(days));
  const scenarios = (Object.keys(a) as Scenario[]).map((s) => {
    const x = a[s];
    const impressions = x.cpm > 0 ? (total / x.cpm) * 1000 : 0;
    const reach = Math.round(impressions / 1.8); // frequência média estimada
    const conversations = x.costPerConversation > 0 ? Math.floor(total / x.costPerConversation) : 0;
    const sales = Math.floor(conversations * x.conversionRate);
    const revenue = sales * Math.max(0, ticket);
    return { scenario: s, reach, conversations, sales, revenue, roas: total > 0 ? revenue / total : null };
  });
  return { total, scenarios };
}

export type CampaignDecision = "continuar" | "pausar" | "ajustar-publico" | "trocar-criativo" | "aumentar-orcamento" | "testar-nova";

/** Sugestão de próxima ação para uma campanha de anúncios a partir dos resultados. */
export function adDecision(input: { spend: number; revenue: number; conversations: number; days: number; ctr?: number | null }): { decision: CampaignDecision; reason: string } {
  const roas = input.spend > 0 ? input.revenue / input.spend : null;
  if (input.days < 3 || input.spend < 30) return { decision: "continuar", reason: "Pouco tempo ou verba para conclusões: deixe rodar pelo menos 3 dias." };
  if (input.ctr !== undefined && input.ctr !== null && input.ctr < 0.008) return { decision: "trocar-criativo", reason: "Poucas pessoas clicam: o criativo não está chamando atenção." };
  if (input.conversations === 0) return { decision: "ajustar-publico", reason: "Gastou sem gerar conversas: o público pode estar errado." };
  if (roas !== null && roas < 1) return { decision: "pausar", reason: `ROAS ${roas.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}x: está gastando mais do que vende.` };
  if (roas !== null && roas >= 3) return { decision: "aumentar-orcamento", reason: `ROAS ${roas.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}x: aumente 20% a cada 3 dias, acompanhando.` };
  if (roas !== null && roas < 2) return { decision: "testar-nova", reason: `ROAS ${roas.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}x: teste um novo produto ou oferta em paralelo.` };
  return { decision: "continuar", reason: "Resultado saudável: mantenha e acompanhe." };
}

export const DECISION_LABEL: Record<CampaignDecision, string> = {
  continuar: "Continuar",
  pausar: "Pausar",
  "ajustar-publico": "Ajustar o público",
  "trocar-criativo": "Trocar o criativo",
  "aumentar-orcamento": "Aumentar o orçamento aos poucos",
  "testar-nova": "Testar uma nova campanha",
};

/** Indicadores de um anúncio a partir dos resultados registrados. */
export function adMetrics(a: { spend: number; impressions: number; clicks: number; conversations: number; revenue: number }) {
  return {
    ctr: a.impressions > 0 ? a.clicks / a.impressions : null,
    cpc: a.clicks > 0 ? a.spend / a.clicks : null,
    costPerConversation: a.conversations > 0 ? a.spend / a.conversations : null,
    roas: a.spend > 0 ? a.revenue / a.spend : null,
  };
}
