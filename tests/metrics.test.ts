import { describe, expect, it } from "vitest";
import { periodRange, previousRange, totals, series, campaignHealth, addDays } from "@/lib/metrics";
import { MetricInput, CampaignInput, type Metric, type Campaign } from "@/lib/schemas";

const m = (date: string, o: Partial<Metric> = {}): Metric => ({ ...MetricInput.parse({ date, ...o }), id: date, createdAt: "", updatedAt: "" });

describe("períodos", () => {
  it("calcula 7 dias, mês atual e mês anterior", () => {
    expect(periodRange("7d", "2026-11-30")).toEqual({ start: "2026-11-24", end: "2026-11-30" });
    expect(periodRange("mes", "2026-11-30")).toEqual({ start: "2026-11-01", end: "2026-11-30" });
    expect(periodRange("mes-anterior", "2026-03-15")).toEqual({ start: "2026-02-01", end: "2026-02-28" });
    expect(periodRange("mes-anterior", "2026-01-10")).toEqual({ start: "2025-12-01", end: "2025-12-31" });
    expect(periodRange("personalizado", "2026-11-30", { start: "2026-11-20", end: "2026-11-10" })).toEqual({ start: "2026-11-10", end: "2026-11-20" });
  });
  it("período anterior tem o mesmo tamanho", () => {
    expect(previousRange({ start: "2026-11-24", end: "2026-11-30" })).toEqual({ start: "2026-11-17", end: "2026-11-23" });
  });
});

describe("totais", () => {
  it("calcula ROAS, custo por cliente, conversão e seguidores", () => {
    const t = totals([
      m("2026-11-01", { revenue: 1000, adSpend: 250, newCustomers: 5, leads: 20, orders: 10, igFollowers: 1000 }),
      m("2026-11-02", { revenue: 500, adSpend: 0, orders: 5, igFollowers: 1030, source: "simulado" }),
    ]);
    expect(t.roas).toBe(6);
    expect(t.cac).toBe(50);
    expect(t.conversion).toBe(0.75);
    expect(t.followerGrowth).toBe(30);
    expect(t.sources).toEqual({ real: 0, manual: 1, simulado: 1, projecao: 0 });
  });
  it("não divide por zero", () => {
    const t = totals([]);
    expect(t.roas).toBeNull();
    expect(t.cac).toBeNull();
    expect(t.followerGrowth).toBeNull();
  });
  it("agrupa por semana começando na segunda", () => {
    const s = series([m("2026-11-29", { revenue: 10 }), m("2026-11-30", { revenue: 20 }), m("2026-12-01", { revenue: 5 })], "semana");
    expect(s.map((x) => [x.key, x.revenue])).toEqual([["2026-11-23", 10], ["2026-11-30", 25]]);
  });
});

describe("saúde da campanha", () => {
  const c = (o: Partial<Campaign>): Campaign => ({ ...CampaignInput.parse({ name: "Natal", type: "natal", startDate: "2026-11-20", endDate: "2026-12-20", status: "ativa", ...o }), id: "1", createdAt: "", updatedAt: "" });
  it("alerta campanha ativa sem resultados", () => expect(campaignHealth(c({}), "2026-11-30").level).toBe("atencao"));
  it("alerta ROAS baixo", () => expect(campaignHealth(c({ revenue: 100, spend: 100 }), "2026-11-30").level).toBe("atencao"));
  it("reconhece ROAS ótimo", () => expect(campaignHealth(c({ revenue: 1000, spend: 100, sales: 10 }), "2026-11-30").level).toBe("otima"));
  it("ignora rascunho", () => expect(campaignHealth(c({ status: "rascunho" }), addDays("2026-11-30", 0)).level).toBe("sem-dados"));
});
