import { describe, expect, it } from "vitest";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import * as S from "@/lib/ai/schemas";

describe("esquemas de saída estruturada para o Claude", () => {
  it.each(["DailyBrief", "StoreReport", "Advice", "FeedPost", "StorySequence", "ReelsScript", "CaptionSet", "WhatsAppMessages", "CampaignResult", "CalendarPlan", "StudioPack", "SmartReport", "CrmPlan"] as const)("%s converte para JSON Schema", (k) => {
    const f = betaZodOutputFormat(S[k] as never) as unknown as { schema: Record<string, unknown> };
    expect(JSON.stringify(f.schema)).toContain('"type":"object"');
  });
});
