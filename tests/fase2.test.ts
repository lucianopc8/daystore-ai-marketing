import { describe, expect, it } from "vitest";
import { buildContext } from "@/lib/ai/context";
import * as rules from "@/lib/ai/rules";
import { demoData } from "@/lib/demo";
import { AiRequest, CampaignResult, CrmPlan, SmartReport, StudioPack } from "@/lib/ai/schemas";
import { CalendarItemInput, ContactInput, SettingsInput, type Contact } from "@/lib/schemas";
import { nextAction, normalizeContact, parseImport, segmentFor, suggestedStage } from "@/lib/crm";
import { waLink, waNumber } from "@/lib/whatsapp";

const today = "2026-11-30";
const withMeta = <T,>(xs: T[]) => xs.map((x, i) => ({ ...x, id: `id${i}`, createdAt: "", updatedAt: "" }));
const contact = (over: Partial<Contact> = {}): Contact => ({ ...ContactInput.parse({ name: "Ana Souza", phone: "11987654321" }), id: "c1", createdAt: "", updatedAt: "", ...over });

function ctx(empty: boolean, calendar: ReturnType<typeof CalendarItemInput.parse>[] = []) {
  const d = demoData(today);
  return buildContext({
    today,
    settings: SettingsInput.parse({ city: "Campinas" }),
    products: empty ? [] : withMeta(d.products),
    campaigns: empty ? [] : withMeta(d.campaigns),
    calendar: withMeta(calendar),
    metrics: empty ? [] : withMeta(d.metrics),
    contacts: empty ? [] : withMeta(d.contacts),
    tasks: [],
  });
}

describe.each([["sem dados", true], ["com dados simulados", false]])("Fase 2 · motor de regras %s", (_n, empty) => {
  const c = ctx(empty as boolean);
  it("estúdio criativo segue o esquema e inclui opção de sair no WhatsApp", () => {
    const r = StudioPack.parse(rules.studio(c, { action: "studio", productName: "Colar ponto de luz", price: 79.9, description: "banhado a ouro" }));
    expect(r.stories.length).toBeGreaterThanOrEqual(3);
    expect(r.whatsapp).toMatch(/SAIR/);
    expect(r.photoNotes).toBe("");
    expect(r.caption).toMatch(/Colar ponto de luz/);
  });
  it("estúdio sem IA avisa que a foto não foi analisada", () => {
    const r = rules.studio(c, { action: "studio", productName: "Bolsa", image: "data:image/jpeg;base64,AAAA" });
    expect(r.photoNotes).toMatch(/Claude/);
  });
  it.each(["diario", "semanal", "mensal"] as const)("relatório %s segue o esquema", (p) => {
    const r = SmartReport.parse(rules.smartReport(c, p));
    expect(r.actions.length).toBeGreaterThanOrEqual(1);
    expect(r.actions.length).toBeLessThanOrEqual(5);
    if (empty) expect(r.summary).toMatch(/Não há resultados/);
    else expect(r.summary).toMatch(/SIMULADA/);
  });
  it("plano do CRM tem os 5 grupos com opção de sair", () => {
    const r = CrmPlan.parse(rules.crmPlan(c));
    expect(r.groups).toHaveLength(5);
    r.groups.forEach((g) => expect(g.message).toMatch(/SAIR/));
  });
  it("campanha para um produto fora do catálogo usa o nome informado", () => {
    const r = CampaignResult.parse(rules.campaign(c, AiRequest.parse({ action: "campaign", type: "novidades", startDate: today, endDate: "2026-12-06", productName: "Tiara pérola", productDetails: "preço R$ 49,90" }) as never));
    expect(JSON.stringify(r)).toMatch(/Tiara pérola/);
  });
});

describe("relatório usa resultados por conteúdo", () => {
  it("aponta o melhor e o pior conteúdo", () => {
    const mk = (title: string, views: number) => CalendarItemInput.parse({ date: "2026-11-28", kind: "reels", title, status: "publicado", resultViews: views });
    const r = rules.smartReport(ctx(true, [mk("Reels brinco", 5000), mk("Post institucional", 200), mk("Story enquete", 3000)]), "semanal");
    expect(r.worked.join(" ")).toMatch(/Reels brinco/);
    expect(r.notWorked.join(" ")).toMatch(/Post institucional/);
  });
});

describe("CRM", () => {
  it("contato antigo sem campos novos é normalizado", () => {
    const old = { ...contact() } as Partial<Contact>;
    delete old.stage; delete old.purchaseLog; delete old.productsViewed;
    const n = normalizeContact(old as Contact);
    expect(n.stage).toBe("lead-novo");
    expect(n.purchaseLog).toEqual([]);
  });
  it("classifica estágios", () => {
    expect(suggestedStage(contact(), today)).toBe("lead-novo");
    expect(suggestedStage(contact({ interest: "brincos" }), today)).toBe("interessado");
    expect(suggestedStage(contact({ purchases: 1, totalSpent: 100, lastPurchase: "2026-11-01" }), today)).toBe("cliente");
    expect(suggestedStage(contact({ purchases: 2, totalSpent: 900, lastPurchase: "2026-11-01" }), today)).toBe("vip");
    expect(suggestedStage(contact({ purchases: 6, totalSpent: 300, lastPurchase: "2026-11-01" }), today)).toBe("vip");
    expect(suggestedStage(contact({ purchases: 9, totalSpent: 2000, lastPurchase: "2026-06-01" }), today)).toBe("inativo");
  });
  it("segmento acompanha o estágio", () => {
    expect(segmentFor(contact(), "vip", today)).toBe("vip");
    expect(segmentFor(contact(), "inativo", today)).toBe("inativo");
    expect(segmentFor(contact({ purchases: 4 }), "cliente", today)).toBe("frequente");
  });
  it("próxima ação respeita o consentimento", () => {
    expect(nextAction(contact({ interest: "colar" }), today).channel).toBe("Instagram");
    const a = nextAction(contact({ optIn: true, productsViewed: ["Brinco gota"] }), today);
    expect(a.channel).toBe("WhatsApp");
    expect(a.action).toMatch(/Brinco gota/);
    expect(a.urgency).toBe("alta");
  });
  it("importa lista colada", () => {
    const r = parseImport("Nome;WhatsApp\nAna Souza; 11 98765-4321\nBruna, (21) 99876-5432\nlinha ruim\nCarla\t19999998888");
    expect(r.ok.map((x) => x.phone)).toEqual(["11987654321", "21998765432", "19999998888"]);
    expect(r.bad).toEqual(["linha ruim"]);
  });
  it("link do WhatsApp inclui o DDI 55", () => {
    expect(waNumber("11987654321")).toBe("5511987654321");
    expect(waNumber("5511987654321")).toBe("5511987654321");
    expect(waLink("11987654321", "Oi Ana")).toBe("https://wa.me/5511987654321?text=Oi%20Ana");
  });
});

describe("entrada do estúdio", () => {
  it("aceita foto em data URL e recusa outro formato", () => {
    expect(AiRequest.safeParse({ action: "studio", productName: "Brinco", image: "data:image/png;base64,iVBORw0KGgo=" }).success).toBe(true);
    expect(AiRequest.safeParse({ action: "studio", productName: "Brinco", image: "data:image/gif;base64,R0lGOD" }).success).toBe(false);
    expect(AiRequest.safeParse({ action: "studio", productName: "B" }).success).toBe(false);
  });
});
