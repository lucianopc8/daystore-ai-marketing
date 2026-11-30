import type { CalendarKind, CalendarStatus } from "@/lib/schemas";

export const KIND_INFO: Record<CalendarKind, { label: string; dot: string; chip: string }> = {
  post: { label: "Post", dot: "bg-rose-gold", chip: "bg-blush-100 text-rose-deep" },
  story: { label: "Story", dot: "bg-champagne-400", chip: "bg-champagne-100 text-[#7a5a2b]" },
  reels: { label: "Reels", dot: "bg-ink", chip: "bg-ink text-white" },
  campanha: { label: "Campanha", dot: "bg-purple-400", chip: "bg-purple-50 text-purple-700" },
  promocao: { label: "Promoção", dot: "bg-red-400", chip: "bg-red-50 text-red-700" },
  anuncio: { label: "Anúncio", dot: "bg-sky-400", chip: "bg-sky-50 text-sky-700" },
  whatsapp: { label: "WhatsApp", dot: "bg-emerald-500", chip: "bg-emerald-50 text-emerald-700" },
};

export const STATUS_INFO: Record<CalendarStatus, { label: string; tone: "neutral" | "gold" | "blue" | "green" | "rose" }> = {
  ideia: { label: "Ideia", tone: "neutral" },
  planejado: { label: "Planejado", tone: "gold" },
  produzido: { label: "Produzido", tone: "blue" },
  publicado: { label: "Publicado", tone: "green" },
  analisado: { label: "Resultado analisado", tone: "rose" },
};
