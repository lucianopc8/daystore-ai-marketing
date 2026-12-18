import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

const PUBLIC = ["/login", "/api/status", "/api/keepalive", "/auth"];

const OFFLINE_HTML = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Day Store · banco de dados fora do ar</title></head><body style="font-family:system-ui,sans-serif;background:#FDF9F8;color:#2b2326;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:16px"><div style="max-width:440px"><h1 style="font-size:22px">O banco de dados não respondeu</h1><p>O Supabase pode estar pausado (o plano grátis pausa após 7 dias sem uso) ou instável. Entre em supabase.com/dashboard, abra o projeto e clique em <b>Restore project</b> se ele estiver pausado. Seus dados não se perdem.</p><p><a href="" style="color:#9c4a5e">Tentar de novo</a></p></div></body></html>`;

export async function middleware(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  // Modo local (sem Supabase): sem autenticação. A interface sinaliza isso em Configurações.
  if (!url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const path = request.nextUrl.pathname;
  if (path.startsWith("/api/keepalive")) return response;
  // Se o Supabase não responder (ex.: projeto pausado), mostra um aviso em vez de travar até o timeout da Vercel.
  const result = await Promise.race([
    supabase.auth.getUser().then((r) => ({ ok: true as const, user: r.data.user })).catch(() => ({ ok: false as const, user: null })),
    new Promise<{ ok: false; user: null }>((res) => setTimeout(() => res({ ok: false, user: null }), 8000)),
  ]);
  if (!result.ok && !path.startsWith("/login")) {
    if (path.startsWith("/api/")) return NextResponse.json({ error: "Banco de dados indisponível. O Supabase pode estar pausado." }, { status: 503 });
    return new NextResponse(OFFLINE_HTML, { status: 503, headers: { "content-type": "text/html; charset=utf-8" } });
  }
  const data = { user: result.user };
  if (!data.user && !PUBLIC.some((p) => path.startsWith(p))) {
    if (path.startsWith("/api/")) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    return NextResponse.redirect(login);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp)$).*)"],
};
