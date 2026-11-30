import { describe, expect, it } from "vitest";
import { buildContext, upcomingDates, commemorativeDates } from "@/lib/ai/context";
import * as rules from "@/lib/ai/rules";
import { demoData } from "@/lib/demo";
import { Advice, ADVICE_TOPICS, CalendarPlan, CampaignResult, CaptionSet, DailyBrief, FeedPost, FEED_TYPES, REELS_TYPES, ReelsScript, StoreReport, StorySequence, WA_PURPOSES, WA_STYLES, WhatsAppMessages, type AdviceTopic } from "@/lib/ai/schemas";
import { SettingsInput, CalendarItemInput } from "@/lib/schemas";

const today = "2026-11-30";
const withMeta = <T,>(xs: T[]) => xs.map((x, i) => ({ ...x, id: `id${i}`, createdAt: "", updatedAt: "" }));

function ctx(empty: boolean) {
  const d = demoData(today);
  return buildContext({
    today,
    settings: SettingsInput.parse({ city: "Campinas", instagram: "daystore" }),
    products: empty ? [] : withMeta(d.products),
    campaigns: empty ? [] : withMeta(d.campaigns),
    calendar: [],
    metrics: empty ? [] : withMeta(d.metrics),
    contacts: empty ? [] : withMeta(d.contacts),
    tasks: [],
  });
}

describe.each([["sem dados", true], ["com dados simulados", false]])("motor de regras %s", (_n, empty) => {
  const c = ctx(empty as boolean);
  it("briefing diário segue o esquema", () => expect(() => DailyBrief.parse(rules.dailyBrief(c))).not.toThrow());
  it("relatório segue o esquema e tem 7 dias", () => {
    const r = StoreReport.parse(rules.analyzeStore(c));
    expect(r.weekPlan).toHaveLength(7);
    if (!empty) expect(r.diagnosis).toMatch(/SIMULADOS/);
  });
  it("conselhos para todos os temas", () => {
    for (const t of Object.keys(ADVICE_TOPICS) as AdviceTopic[]) expect(() => Advice.parse(rules.advice(c, t))).not.toThrow();
  });
  it("feed, stories, reels e legendas", () => {
    for (const type of Object.keys(FEED_TYPES) as (keyof typeof FEED_TYPES)[]) FeedPost.parse(rules.instagramFeed(c, { action: "instagram-feed", type }));
    for (const type of Object.keys(REELS_TYPES) as (keyof typeof REELS_TYPES)[]) ReelsScript.parse(rules.instagramReels(c, { action: "instagram-reels", type }));
    expect(StorySequence.parse(rules.instagramStories(c, { action: "instagram-stories" })).stories).toHaveLength(5);
    CaptionSet.parse(rules.instagramCaption(c, { action: "instagram-caption", productName: "Brinco gota" }));
  });
  it("toda mensagem de WhatsApp tem opção de sair", () => {
    for (const purpose of Object.keys(WA_PURPOSES) as (keyof typeof WA_PURPOSES)[])
      for (const style of Object.keys(WA_STYLES) as (keyof typeof WA_STYLES)[]) {
        const r = WhatsAppMessages.parse(rules.whatsappMessages(c, { action: "whatsapp", purpose, style }));
        r.variants.forEach((v) => expect(v.message).toMatch(/SAIR/));
      }
  });
  it("campanha completa", () => {
    const r = CampaignResult.parse(rules.campaign(c, { action: "campaign", type: "natal", productIds: [], startDate: "2026-12-01", endDate: "2026-12-24", budget: 300 }));
    expect(r.plan.calendar.length).toBeGreaterThan(0);
    expect(r.plan.whatsappMessage).toMatch(/SAIR/);
  });
  it("calendário gera itens válidos para salvar", () => {
    const r = CalendarPlan.parse(rules.calendarPlan(c, { action: "calendar", startDate: today, days: 30 }));
    expect(r.items.length).toBeGreaterThanOrEqual(60);
    r.items.forEach((i) => CalendarItemInput.parse({ ...i, status: "planejado" }));
  });
});

describe("datas comemorativas", () => {
  it("Dia das Mães é o 2º domingo de maio e Black Friday a última sexta de novembro", () => {
    const d = Object.fromEntries(commemorativeDates(2026).map((x) => [x.name, x.date]));
    expect(d["Dia das Mães"]).toBe("2026-05-10");
    expect(d["Black Friday"]).toBe("2026-11-27");
  });
  it("Natal aparece como próxima data em 30/11", () => expect(upcomingDates(today)[0].name).toBe("Natal"));
});
