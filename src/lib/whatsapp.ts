import type { Contact, ContactSegment } from "@/lib/schemas";

export const SEGMENTS: Record<ContactSegment, string> = {
  novo: "Novos contatos",
  recente: "Clientes recentes",
  vip: "Clientes VIP",
  inativo: "Clientes inativos",
  frequente: "Compram com frequência",
};
export const OPT_OUT_LINE = "\n\n(Se não quiser mais receber nossas mensagens, responda SAIR.)";
/** A mensagem precisa oferecer a opção de parar de receber. */
export const hasOptOut = (m: string) => /(\bsair\b|parar de receber|não quiser mais receber)/i.test(m);
/** Só pode receber quem deu consentimento, não pediu para sair e não é contato simulado. */
export const canMessage = (c: Pick<Contact, "optIn" | "optOut" | "source">) => c.optIn && !c.optOut && c.source !== "simulado";
/** Número no formato do wa.me: com DDI 55 quando a pessoa cadastrou só DDD + número. */
export const waNumber = (phone: string) => {
  const d = phone.replace(/\D/g, "");
  return d.length <= 11 ? `55${d}` : d;
};
export const waLink = (phone: string, text?: string) => `https://wa.me/${waNumber(phone)}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
