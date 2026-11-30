import { ComingSoon } from "@/components/coming-soon";

export default function Page() {
  return (
    <ComingSoon
      phase={2}
      title="Relatório Inteligente"
      description="Relatórios automáticos diários, semanais e mensais em linguagem simples: o que funcionou, o que não funcionou, oportunidades e as 3 a 5 ações principais."
      features={["Relatório diário, semanal e mensal", "Conteúdos, produtos e campanhas com melhor desempenho", "Conteúdos com baixa visualização ou conversão", "Plano de ação com 3 a 5 prioridades", "Exportar em PDF"]}
      available={[{ href: "/marketing-ia", label: "Analisar minha loja (relatório completo)" }, { href: "/", label: "Dashboard com comparativos" }]}
    />
  );
}
