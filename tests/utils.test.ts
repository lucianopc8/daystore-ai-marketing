import { describe, expect, it } from "vitest";
import { canMessage, hasOptOut } from "@/lib/whatsapp";
import { resolvePlanDate, channelToKind } from "@/lib/campaigns";
import { simulate, adDecision } from "@/lib/ads";
import { ContactInput } from "@/lib/schemas";

describe("WhatsApp", () => {
  it("bloqueia sem consentimento, opt-out e simulados", () => {
    expect(canMessage({ optIn: true, optOut: false, source: "manual" })).toBe(true);
    expect(canMessage({ optIn: false, optOut: false, source: "manual" })).toBe(false);
    expect(canMessage({ optIn: true, optOut: true, source: "manual" })).toBe(false);
    expect(canMessage({ optIn: true, optOut: false, source: "simulado" })).toBe(false);
  });
  it("detecta opção de sair", () => {
    expect(hasOptOut("Oi! Responda SAIR para não receber.")).toBe(true);
    expect(hasOptOut("Oi! Promoção hoje.")).toBe(false);
  });
  it("normaliza telefone e valida", () => {
    expect(ContactInput.parse({ name: "Ana", phone: "(11) 98765-4321" }).phone).toBe("11987654321");
    expect(() => ContactInput.parse({ name: "Ana", phone: "123" })).toThrow();
  });
});

describe("campanhas", () => {
  it("converte datas do plano", () => {
    expect(resolvePlanDate("03/12", 0, 5, "2026-11-30", "2026-12-10")).toBe("2026-12-03");
    expect(resolvePlanDate("02/01", 0, 5, "2026-12-20", "2027-01-10")).toBe("2027-01-02");
    expect(resolvePlanDate("Dia 3", 0, 5, "2026-11-30", "2026-12-10")).toBe("2026-12-02");
    expect(resolvePlanDate("Lançamento", 4, 5, "2026-11-30", "2026-12-10")).toBe("2026-12-10");
  });
  it("mapeia canal para tipo", () => {
    expect(channelToKind("Stories + WhatsApp")).toBe("whatsapp");
    expect(channelToKind("Feed + Reels")).toBe("reels");
  });
});

describe("simulador de anúncios", () => {
  it("R$ 20 x 7 dias = R$ 140 e cenários ordenados", () => {
    const r = simulate(20, 7, 90);
    expect(r.total).toBe(140);
    const [c, e, o] = r.scenarios;
    expect(c.sales).toBeLessThanOrEqual(e.sales);
    expect(e.sales).toBeLessThanOrEqual(o.sales);
  });
  it("sugere pausar quando ROAS < 1", () => expect(adDecision({ spend: 200, revenue: 100, conversations: 10, days: 5 }).decision).toBe("pausar"));
  it("sugere aumentar quando ROAS >= 3", () => expect(adDecision({ spend: 100, revenue: 400, conversations: 10, days: 5 }).decision).toBe("aumentar-orcamento"));
});
