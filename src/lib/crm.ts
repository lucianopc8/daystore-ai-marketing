import type { Contact, ContactStage } from "@/lib/schemas";
import { brl, diffDays, formatDateBR } from "@/lib/metrics";

export const STAGES: Record<ContactStage, { label: string; tone: "neutral" | "blue" | "green" | "gold" | "red" }> = {
  "lead-novo": { label: "Lead novo", tone: "neutral" },
  interessado: { label: "Interessado", tone: "blue" },
  cliente: { label: "Cliente", tone: "green" },
  vip: { label: "Cliente VIP", tone: "gold" },
  inativo: { label: "Cliente inativo", tone: "red" },
};

/** Regras de classificação (ajustáveis): VIP por valor ou frequência, inativo após 90 dias sem compra. */
export const CRM_RULES = { vipSpent: 800, vipPurchases: 6, inactiveDays: 90, recentDays: 30 };

/** Normaliza contatos antigos (antes da Fase 2) que não têm os campos novos. */
export function normalizeContact(c: Contact): Contact {
  return {
    ...c,
    stage: c.stage ?? "lead-novo",
    interest: c.interest ?? "",
    productsViewed: c.productsViewed ?? [],
    purchaseLog: c.purchaseLog ?? [],
  };
}

export function suggestedStage(c: Contact, today: string): ContactStage {
  const x = normalizeContact(c);
  if (x.purchases === 0) return x.interest || x.productsViewed.length ? "interessado" : "lead-novo";
  if (x.lastPurchase && diffDays(today, x.lastPurchase) > CRM_RULES.inactiveDays) return "inativo";
  if (x.totalSpent >= CRM_RULES.vipSpent || x.purchases >= CRM_RULES.vipPurchases) return "vip";
  return "cliente";
}

/** Segmento de WhatsApp coerente com o estágio do CRM. */
export function segmentFor(c: Contact, stage: ContactStage, today: string): Contact["segment"] {
  if (stage === "vip") return "vip";
  if (stage === "inativo") return "inativo";
  if (stage === "lead-novo" || stage === "interessado") return "novo";
  if (c.purchases >= 3) return "frequente";
  if (c.lastPurchase && diffDays(today, c.lastPurchase) <= CRM_RULES.recentDays) return "recente";
  return "recente";
}

export type NextAction = { action: string; channel: "WhatsApp" | "Instagram" | "Loja"; urgency: "alta" | "media" | "baixa" };

export function nextAction(c: Contact, today: string): NextAction {
  const x = normalizeContact(c);
  const first = x.name.split(" ")[0];
  const canWa = x.optIn && !x.optOut;
  const via = canWa ? "WhatsApp" : "Instagram";
  const days = x.lastPurchase ? diffDays(today, x.lastPurchase) : null;
  const viewed = x.productsViewed[0];
  switch (suggestedStage(x, today)) {
    case "lead-novo":
      return { action: canWa ? `Mandar boas-vindas para ${first} com o catálogo e perguntar o que ela procura.` : `Pedir autorização para enviar novidades pelo WhatsApp (oferecer 10% na primeira compra).`, channel: via, urgency: "media" };
    case "interessado":
      return { action: viewed ? `Retomar a conversa sobre ${viewed}: mandar foto em uso e oferecer reserva.` : `Mandar 3 opções ligadas ao interesse "${x.interest || "acessórios"}" e oferecer reserva.`, channel: via, urgency: "alta" };
    case "vip":
      return { action: `Dar acesso antecipado às novidades e um mimo VIP. ${first} já gastou ${brl(x.totalSpent)}.`, channel: via, urgency: days !== null && days > 45 ? "alta" : "media" };
    case "inativo":
      return { action: `Mensagem "sentimos sua falta" com novidade da categoria que ${first} comprou${x.lastPurchase ? ` (última compra em ${formatDateBR(x.lastPurchase)})` : ""}. Se não responder em 5 dias, cupom de volta.`, channel: via, urgency: "alta" };
    default:
      return { action: days !== null && days >= 20 ? `Mostrar peças que combinam com a última compra (ticket médio ${brl(x.totalSpent / Math.max(1, x.purchases))}).` : `Pedir uma foto usando a peça (prova social) e convidar para a lista VIP.`, channel: via, urgency: days !== null && days >= 20 ? "media" : "baixa" };
  }
}

/** Importa linhas "Nome; WhatsApp" (ou separadas por vírgula/tab). Todos entram SEM consentimento. */
export function parseImport(text: string) {
  const ok: { name: string; phone: string }[] = [];
  const bad: string[] = [];
  text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).forEach((line) => {
    const parts = line.split(/[;\t]|,(?=\s*[+\d(])/).map((s) => s.trim());
    const name = parts[0] ?? "";
    const phone = (parts[1] ?? "").replace(/\D/g, "");
    if (name.length >= 2 && phone.length >= 10 && phone.length <= 13) ok.push({ name: name.slice(0, 120), phone });
    else if (!/^nome\b/i.test(line)) bad.push(line);
  });
  return { ok, bad };
}

