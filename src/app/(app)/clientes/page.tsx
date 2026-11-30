import { ComingSoon } from "@/components/coming-soon";

export default function Page() {
  return (
    <ComingSoon
      phase={2}
      title="Clientes / CRM"
      description="CRM simples de clientes e leads, com classificação automática e a próxima ação sugerida pela IA para cada cliente ou grupo."
      features={["Nome, WhatsApp, origem, interesse, produtos vistos", "Última compra, total de compras e valor gasto", "Classificação: lead novo, interessado, cliente, VIP, inativo", "Próxima ação sugerida pela IA", "Histórico de mensagens e compras", "Importação de contatos"]}
      available={[{ href: "/whatsapp", label: "Contatos e segmentos (WhatsApp)" }]}
    />
  );
}
