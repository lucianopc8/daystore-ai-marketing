import { NextResponse } from "next/server";

/**
 * Chamado uma vez por dia pelo Cron da Vercel (vercel.json) para gerar atividade no banco
 * e evitar que o plano grátis do Supabase pause o projeto após 7 dias sem uso.
 * Não lê nem devolve dados: a consulta como visitante é recusada pelo próprio banco.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.json({ ok: true, database: "local" });
  try {
    const r = await fetch(`${url}/rest/v1/store_settings?select=owner_id&limit=1`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    return NextResponse.json({ ok: r.status < 500, status: r.status });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
