"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Database, Sparkles, Camera, MessageCircle, ShieldCheck, FlaskConical, Trash2, LogOut, BarChart3, PlugZap, RefreshCw } from "lucide-react";
import { api, notifyChange, useSettings, useStatus } from "@/lib/client/api";
import { collectionNames, type SettingsInput } from "@/lib/schemas";
import { Badge, Button, Card, Field, Input, Notice, PageHeader, Skeleton, Textarea, useToast } from "@/components/ui";

export default function SettingsPage() {
  const { settings, save } = useSettings();
  const status = useStatus();
  const toast = useToast();
  const [integrations, setIntegrations] = useState<IntegrationInfo[] | null>(null);
  useEffect(() => { api<IntegrationInfo[]>("/api/integrations").then(setIntegrations).catch(() => setIntegrations([])); }, []);
  const [f, setF] = useState<SettingsInput | null>(null);
  const [saving, setSaving] = useState(false);
  const [demoBusy, setDemoBusy] = useState<"load" | "clear" | null>(null);
  useEffect(() => { if (settings) setF(settings); }, [settings]);

  const demo = async (action: "load" | "clear") => {
    if (action === "load" && !confirm("Carregar dados SIMULADOS de exemplo? Eles ficam marcados como simulados e podem ser apagados depois.")) return;
    setDemoBusy(action);
    try {
      const r = await api<{ loaded?: number; removed?: number }>("/api/demo", { method: "POST", body: JSON.stringify({ action }) });
      collectionNames.forEach(notifyChange);
      try { localStorage.removeItem("daystore.brief"); } catch { /* sem armazenamento */ }
      toast(action === "load" ? `${r.loaded} registros simulados carregados` : `${r.removed} registros simulados apagados`);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setDemoBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Configurações" subtitle="Perfil da loja (usado pela IA), integrações e dados." />

      <Card title="Perfil da loja" subtitle="Quanto mais completo, mais específicas ficam as recomendações da IA">
        {!f ? <Skeleton className="h-60" /> : (
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={async (e) => {
            e.preventDefault();
            setSaving(true);
            try { await save(f); toast("Perfil salvo"); try { localStorage.removeItem("daystore.brief"); } catch { /* */ } } catch (err) { toast((err as Error).message, "error"); } finally { setSaving(false); }
          }}>
            <Field label="Nome da loja"><Input value={f.storeName} onChange={(e) => setF({ ...f, storeName: e.target.value })} /></Field>
            <Field label="Cidade / bairro"><Input value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} placeholder="Ex.: Campinas" /></Field>
            <Field label="Instagram"><Input value={f.instagram} onChange={(e) => setF({ ...f, instagram: e.target.value })} placeholder="@daystore" /></Field>
            <Field label="WhatsApp da loja"><Input value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} placeholder="(11) 99999-9999" /></Field>
            <Field label="Público principal" className="sm:col-span-2"><Textarea value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value })} /></Field>
            <Field label="Tom de voz"><Input value={f.tone} onChange={(e) => setF({ ...f, tone: e.target.value })} /></Field>
            <Field label="Melhores horários" hint="Ex.: 12h e 19h"><Input value={f.bestHours} onChange={(e) => setF({ ...f, bestHours: e.target.value })} /></Field>
            <Field label="Diferenciais da loja" className="sm:col-span-2"><Textarea value={f.differentials} onChange={(e) => setF({ ...f, differentials: e.target.value })} placeholder="Ex.: embalagem para presente grátis, entrega no mesmo dia, peças antialérgicas" /></Field>
            <Field label="Meta de vendas do mês pelo marketing (R$)"><Input inputMode="decimal" value={String(f.monthlyGoal)} onChange={(e) => setF({ ...f, monthlyGoal: Number(e.target.value.replace(/[^\d]/g, "")) || 0 })} /></Field>
            <div className="flex items-end justify-end sm:col-span-2"><Button type="submit" loading={saving}>Salvar perfil</Button></div>
          </form>
        )}
      </Card>

      <Card title="Integrações" subtitle="Chaves e tokens ficam só no servidor (variáveis de ambiente da Vercel)">
        <div id="integracoes" className="grid scroll-mt-24 gap-3 md:grid-cols-2">
          <Integration icon={<Sparkles className="h-5 w-5" />} name="IA (Claude / Anthropic)" ok={!!status?.ai.connected} okText={`Conectada · ${status?.ai.model ?? ""}`} pendingText="Sem chave: usando o motor de regras interno" how="Defina ANTHROPIC_API_KEY nas variáveis de ambiente do servidor." />
          <Integration icon={<Database className="h-5 w-5" />} name="Banco de dados e login (Supabase)" ok={status?.database === "supabase"} okText="Supabase conectado, login ativo" pendingText="Modo local: dados em arquivo no servidor, sem login" how="Crie um projeto no Supabase, rode as migrations de supabase/migrations e defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY." />
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {META_PROVIDERS.map((m) => <MetaIntegration key={m.id} {...m} info={integrations?.find((i) => i.id === m.id)} />)}
        </div>
        <details className="mt-4 rounded-xl bg-blush-50/60 p-4 text-sm text-ink-soft">
          <summary className="cursor-pointer font-medium text-ink">Como conectar a Meta (passo a passo)</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Transforme o Instagram da loja em conta profissional e ligue-o a uma Página do Facebook.</li>
            <li>Em business.facebook.com, crie (ou use) o Gerenciador de Negócios e a conta de anúncios.</li>
            <li>Em developers.facebook.com, crie um app do tipo &quot;Empresa&quot; e adicione os produtos Instagram Graph API, Marketing API e, se quiser, WhatsApp.</li>
            <li>Em Configurações do negócio → Usuários do sistema, crie um usuário do sistema e gere um token com as permissões instagram_basic, instagram_manage_insights, ads_read e (para WhatsApp) whatsapp_business_management.</li>
            <li>Na Vercel (projeto → Settings → Environment Variables), defina META_ACCESS_TOKEN, INSTAGRAM_BUSINESS_ACCOUNT_ID e META_AD_ACCOUNT_ID. Para WhatsApp: WHATSAPP_TOKEN e WHATSAPP_PHONE_NUMBER_ID. Depois faça um novo deploy.</li>
            <li>Volte aqui e clique em &quot;Testar conexão&quot;.</li>
          </ol>
          <p className="mt-2 text-xs text-ink-muted">O sistema só <strong>lê</strong> dados da Meta. Ele não publica posts, não cria nem altera anúncios e não envia mensagens de WhatsApp. Enquanto não estiver conectado, tudo continua funcionando com registro manual.</p>
        </details>
      </Card>

      <Card title={<span className="flex items-center gap-2"><FlaskConical className="h-4 w-4 text-rose-gold" /> Dados simulados</span>} subtitle="Para conhecer o sistema antes de ter dados reais">
        <Notice tone="warn">Dados simulados são exemplos. Eles aparecem sempre com o selo &quot;Simulado&quot;, podem ser ocultados no dashboard e nunca são tratados como resultado da loja. Contatos simulados têm números inexistentes e ficam bloqueados para envio.</Notice>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" loading={demoBusy === "load"} onClick={() => demo("load")}>Carregar dados simulados</Button>
          <Button variant="danger" icon={<Trash2 className="h-4 w-4" />} loading={demoBusy === "clear"} onClick={() => demo("clear")}>Apagar todos os dados simulados</Button>
        </div>
      </Card>

      <Card title={<span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-rose-gold" /> Segurança e privacidade</span>}>
        <ul className="list-disc space-y-1 pl-5 text-sm text-ink-soft">
          <li>Chaves de API ficam apenas no servidor. O navegador nunca recebe a chave da IA.</li>
          <li>Com Supabase, cada usuário só acessa os próprios dados (Row Level Security).</li>
          <li>Todos os dados enviados são validados no servidor antes de salvar.</li>
          <li>WhatsApp: envio só para contatos com consentimento e mensagem com opção de sair.</li>
        </ul>
        {status?.auth && (
          <form action="/auth/signout" method="post" className="mt-3">
            <Button variant="secondary" icon={<LogOut className="h-4 w-4" />} type="submit">Sair da conta</Button>
          </form>
        )}
      </Card>
    </div>
  );
}

function Integration({ icon, name, ok, okText, pendingText, how }: { icon: React.ReactNode; name: string; ok: boolean; okText?: string; pendingText: string; how: string }) {
  return (
    <div className="rounded-xl border border-blush-100 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-ink"><span className="text-rose-gold">{icon}</span><p className="text-sm font-medium">{name}</p></div>
        <Badge tone={ok ? "green" : "gold"}>{ok ? "Conectado" : "Pendente"}</Badge>
      </div>
      <p className="mt-2 text-xs text-ink-soft">{ok ? okText : pendingText}</p>
      {!ok && <p className="mt-1 text-[11px] text-ink-muted">{how}</p>}
    </div>
  );
}

type IntegrationInfo = { id: "instagram" | "meta-ads" | "whatsapp"; label: string; configured: boolean; vars: string[] };

const META_PROVIDERS: { id: IntegrationInfo["id"]; name: string; icon: React.ReactNode; pending: string; uses: string }[] = [
  { id: "instagram", name: "Instagram", icon: <Camera className="h-5 w-5" />, pending: "Pendente: métricas do Instagram são registradas manualmente.", uses: "Lê seguidores, alcance e visualizações do dia e grava como dado real." },
  { id: "meta-ads", name: "Meta Ads", icon: <BarChart3 className="h-5 w-5" />, pending: "Pendente: resultados de anúncios são registrados manualmente.", uses: "Lê gasto, cliques e conversas das campanhas dos últimos 7 dias." },
  { id: "whatsapp", name: "WhatsApp Business API", icon: <MessageCircle className="h-5 w-5" />, pending: "Pendente: envio manual com mensagem pronta (wa.me).", uses: "Somente verifica o número. Envios continuam manuais, com consentimento e opção de sair." },
];

function MetaIntegration({ id, name, icon, pending, uses, info }: (typeof META_PROVIDERS)[number] & { info?: IntegrationInfo }) {
  const toast = useToast();
  const [busy, setBusy] = useState<"test" | "sync" | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const configured = !!info?.configured;
  const test = async () => {
    setBusy("test");
    try {
      const r = await api<{ message: string }>("/api/integrations/test", { method: "POST", body: JSON.stringify({ provider: id }) });
      setResult({ ok: true, text: r.message });
    } catch (e) {
      setResult({ ok: false, text: (e as Error).message });
    } finally { setBusy(null); }
  };
  const sync = async () => {
    setBusy("sync");
    try {
      await api("/api/integrations/instagram-sync", { method: "POST" });
      notifyChange("metrics");
      toast("Números de hoje do Instagram gravados como dado real");
    } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(null); }
  };
  return (
    <div className="flex flex-col rounded-xl border border-blush-100 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-ink"><span className="text-rose-gold">{icon}</span><p className="text-sm font-medium">{name}</p></div>
        {!info ? <Skeleton className="h-5 w-16" /> : <Badge tone={result ? (result.ok ? "green" : "red") : configured ? "blue" : "gold"}>{result ? (result.ok ? "Conectado" : "Erro") : configured ? "Configurado" : "Pendente"}</Badge>}
      </div>
      <p className="mt-2 text-xs text-ink-soft">{configured ? uses : pending}</p>
      {info && !configured && <p className="mt-1 text-[11px] text-ink-muted">Falta definir: {info.vars.join(", ")}</p>}
      {result && <p className={`mt-2 text-xs ${result.ok ? "text-emerald-700" : "text-red-700"}`}>{result.text}</p>}
      <div className="mt-auto flex flex-wrap gap-2 pt-3">
        <Button size="sm" variant="secondary" icon={<PlugZap className="h-3.5 w-3.5" />} loading={busy === "test"} disabled={!configured} onClick={test}>Testar conexão</Button>
        {id === "instagram" && configured && <Button size="sm" variant="ghost" icon={<RefreshCw className="h-3.5 w-3.5" />} loading={busy === "sync"} onClick={sync}>Sincronizar hoje</Button>}
        {id === "meta-ads" && configured && <Link href="/publicidade" className="self-center text-xs text-rose-deep underline">Ver dados</Link>}
      </div>
    </div>
  );
}
