"use client";
import { useEffect, useState } from "react";
import { Database, Sparkles, Camera, MessageCircle, ShieldCheck, FlaskConical, Trash2, LogOut } from "lucide-react";
import { api, notifyChange, useSettings, useStatus } from "@/lib/client/api";
import { collectionNames, type SettingsInput } from "@/lib/schemas";
import { Badge, Button, Card, Field, Input, Notice, PageHeader, Skeleton, Textarea, useToast } from "@/components/ui";

export default function SettingsPage() {
  const { settings, save } = useSettings();
  const status = useStatus();
  const toast = useToast();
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

      <Card title="Integrações">
        <div className="grid gap-3 md:grid-cols-2">
          <Integration icon={<Sparkles className="h-5 w-5" />} name="IA (Claude / Anthropic)" ok={!!status?.ai.connected} okText={`Conectada · ${status?.ai.model ?? ""}`} pendingText="Sem chave: usando o motor de regras interno" how="Defina ANTHROPIC_API_KEY nas variáveis de ambiente do servidor." />
          <Integration icon={<Database className="h-5 w-5" />} name="Banco de dados e login (Supabase)" ok={status?.database === "supabase"} okText="Supabase conectado, login ativo" pendingText="Modo local: dados em arquivo no servidor, sem login" how="Crie um projeto no Supabase, rode supabase/migrations/0001_init.sql e defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY." />
          <Integration icon={<Camera className="h-5 w-5" />} name="Instagram e Meta Ads" ok={false} pendingText="Pendente: métricas são registradas manualmente" how="Requer app aprovado na Meta (Graph API / Marketing API) e conta Instagram Business. Estrutura prevista para a Fase 3." />
          <Integration icon={<MessageCircle className="h-5 w-5" />} name="WhatsApp Business API" ok={false} pendingText="Pendente: envio manual com mensagem pronta" how="Requer WhatsApp Business Platform (Cloud API) via Meta ou provedor oficial, com modelos de mensagem aprovados. Fase 3." />
        </div>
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
