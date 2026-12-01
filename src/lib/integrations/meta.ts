import "server-only";
import { env } from "@/lib/env";
import { HttpError } from "@/lib/api";

/**
 * Conexões oficiais da Meta (Graph API): Instagram profissional, Meta Ads (somente leitura)
 * e WhatsApp Business Cloud API (somente verificação). Os tokens ficam apenas no servidor.
 * Nada aqui publica posts, cria anúncios ou envia mensagens.
 */
const GRAPH = "https://graph.facebook.com/v23.0";

async function graph<T>(path: string, token: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${GRAPH}/${path.replace(/^\//, "")}`);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(15_000) });
  const body = (await res.json().catch(() => ({}))) as { error?: { message?: string; code?: number } } & T;
  if (!res.ok || body.error) {
    const msg = body.error?.message ?? `HTTP ${res.status}`;
    throw new HttpError(502, `A Meta recusou o pedido: ${msg}`);
  }
  return body;
}

export type Provider = "instagram" | "meta-ads" | "whatsapp";

export const PROVIDERS: Record<Provider, { label: string; vars: string[]; configured: () => boolean }> = {
  instagram: { label: "Instagram (Graph API)", vars: ["META_ACCESS_TOKEN", "INSTAGRAM_BUSINESS_ACCOUNT_ID"], configured: () => Boolean(env.metaToken && env.igAccountId) },
  "meta-ads": { label: "Meta Ads (Marketing API)", vars: ["META_ACCESS_TOKEN", "META_AD_ACCOUNT_ID"], configured: () => Boolean(env.metaToken && env.metaAdAccountId) },
  whatsapp: { label: "WhatsApp Business Cloud API", vars: ["WHATSAPP_TOKEN", "WHATSAPP_PHONE_NUMBER_ID"], configured: () => Boolean(env.whatsappToken && env.whatsappPhoneId) },
};

function need(p: Provider) {
  if (!PROVIDERS[p].configured()) throw new HttpError(400, `${PROVIDERS[p].label} não está configurado. Defina ${PROVIDERS[p].vars.join(" e ")} na Vercel.`);
}

/** Testa a conexão e devolve uma descrição curta da conta encontrada. */
export async function testProvider(p: Provider): Promise<string> {
  need(p);
  if (p === "instagram") {
    const r = await graph<{ username?: string; followers_count?: number }>(env.igAccountId, env.metaToken, { fields: "username,followers_count" });
    return `Conectado a @${r.username ?? "?"} (${(r.followers_count ?? 0).toLocaleString("pt-BR")} seguidores)`;
  }
  if (p === "meta-ads") {
    const r = await graph<{ name?: string; currency?: string; account_status?: number }>(`act_${env.metaAdAccountId}`, env.metaToken, { fields: "name,currency,account_status" });
    return `Conta de anúncios "${r.name ?? env.metaAdAccountId}" (${r.currency ?? "BRL"})${r.account_status === 1 ? ", ativa" : ""}`;
  }
  const r = await graph<{ display_phone_number?: string; verified_name?: string }>(env.whatsappPhoneId, env.whatsappToken, { fields: "display_phone_number,verified_name" });
  return `Número ${r.display_phone_number ?? "?"} (${r.verified_name ?? "sem nome verificado"})`;
}

export type MetaAdsRow = { campaign: string; spend: number; impressions: number; clicks: number; conversations: number; start: string; end: string };

/** Campanhas da conta de anúncios nos últimos 7 dias (somente leitura). */
export async function metaAdsLast7d(): Promise<MetaAdsRow[]> {
  need("meta-ads");
  type Row = { campaign_name: string; spend?: string; impressions?: string; clicks?: string; date_start: string; date_stop: string; actions?: { action_type: string; value: string }[] };
  const r = await graph<{ data: Row[] }>(`act_${env.metaAdAccountId}/insights`, env.metaToken, {
    level: "campaign",
    date_preset: "last_7d",
    fields: "campaign_name,spend,impressions,clicks,actions,date_start,date_stop",
    limit: "100",
  });
  return (r.data ?? []).map((x) => ({
    campaign: x.campaign_name,
    spend: Number(x.spend ?? 0),
    impressions: Number(x.impressions ?? 0),
    clicks: Number(x.clicks ?? 0),
    conversations: Number(x.actions?.find((a) => a.action_type.startsWith("onsite_conversion.messaging_conversation_started"))?.value ?? 0),
    start: x.date_start,
    end: x.date_stop,
  }));
}

/** Números do Instagram de ontem/hoje: seguidores (atual), alcance e visualizações do dia. */
export async function instagramToday(): Promise<{ followers: number; reach: number | null; views: number | null; username: string }> {
  need("instagram");
  const acc = await graph<{ username?: string; followers_count?: number }>(env.igAccountId, env.metaToken, { fields: "username,followers_count" });
  const metric = async (name: string) => {
    try {
      const r = await graph<{ data: { name: string; total_value?: { value: number }; values?: { value: number }[] }[] }>(`${env.igAccountId}/insights`, env.metaToken, { metric: name, period: "day", metric_type: "total_value" });
      const d = r.data?.[0];
      return d?.total_value?.value ?? d?.values?.at(-1)?.value ?? null;
    } catch {
      return null;
    }
  };
  const [reach, views] = await Promise.all([metric("reach"), metric("views")]);
  return { followers: acc.followers_count ?? 0, reach, views, username: acc.username ?? "" };
}
