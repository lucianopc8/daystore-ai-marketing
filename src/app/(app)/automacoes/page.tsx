import { ComingSoon } from "@/components/coming-soon";

export default function Page() {
  return (
    <ComingSoon
      phase={3}
      title="Automação de Marketing"
      description="Rotinas que trabalham sozinhas, cada uma podendo ser ligada ou desligada individualmente."
      features={["Produto novo cadastrado: gerar campanha", "Sexta-feira: sugerir campanha de fim de semana", "Campanha com baixo desempenho: alertar", "Produto parado: sugerir promoção", "Cliente inativo: sugerir recuperação", "Data comemorativa próxima: criar plano", "Rotina diária de planejamento de conteúdo", "Resumo semanal de marketing"]}
      available={[{ href: "/", label: "Briefing diário automático no Dashboard" }, { href: "/campanhas", label: "Alertas de campanha (sino de notificações)" }]}
    />
  );
}
