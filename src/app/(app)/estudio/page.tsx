import { ComingSoon } from "@/components/coming-soon";

export default function Page() {
  return (
    <ComingSoon
      phase={2}
      title="Estúdio Criativo de IA"
      description="Informe produto, preço, descrição, público, objetivo e foto, e receba a campanha completa adaptada para Feed, Stories, Reels, WhatsApp e anúncios."
      features={["Upload da foto do produto", "Ideia de campanha e texto promocional", "Legenda, Story e roteiro de Reels", "Criativo para anúncio e texto para WhatsApp", "Sugestão de composição visual", "Prompt para gerar imagem e sugestão de vídeo publicitário", "Botão CRIAR CAMPANHA COMPLETA PARA ESTE PRODUTO"]}
      available={[{ href: "/instagram", label: "Gerar posts, Stories e Reels" }, { href: "/campanhas", label: "Criar campanha com IA" }, { href: "/whatsapp", label: "Mensagens de WhatsApp" }]}
    />
  );
}
