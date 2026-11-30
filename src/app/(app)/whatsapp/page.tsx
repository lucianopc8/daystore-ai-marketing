"use client";
import { useMemo, useState } from "react";
import clsx from "clsx";
import { Wand2, UserPlus, Send, ShieldCheck, Plug, Users, ExternalLink, CheckCircle2, Pencil, Trash2 } from "lucide-react";
import { useAi, useCollection } from "@/lib/client/api";
import { WA_PURPOSES, WA_STYLES, type WhatsAppMessages } from "@/lib/ai/schemas";
import { formatDateBR, todayISO } from "@/lib/metrics";
import type { Contact, ContactSegment, WaCampaign } from "@/lib/schemas";
import { SEGMENTS, OPT_OUT_LINE, hasOptOut, canMessage } from "@/lib/whatsapp";
import { ProductPicker, cleanRef, type ProductRef } from "@/components/product-picker";
import { Badge, Button, Card, CopyButton, EmptyState, EngineBadge, ErrorBox, Field, Input, Modal, Notice, PageHeader, Select, Skeleton, SourceBadge, Tabs, Textarea, useToast } from "@/components/ui";


export default function WhatsAppPage() {
  const [tab, setTab] = useState<"mensagens" | "campanhas" | "contatos">("mensagens");
  return (
    <div className="space-y-6">
      <PageHeader title="Central de WhatsApp Marketing" subtitle="Mensagens que vendem, contatos segmentados e campanhas com consentimento. Nenhuma mensagem é enviada sem a sua ação." />
      <Card>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Plug className="mt-0.5 h-5 w-5 text-amber-500" />
            <div>
              <p className="text-sm font-medium">WhatsApp Business API: integração pendente</p>
              <p className="text-xs text-ink-muted">
                Enquanto a API oficial não estiver conectada, o envio é manual: o sistema abre o WhatsApp com a mensagem pronta para cada contato e você confirma o envio. Contatos sem consentimento ou que pediram para sair ficam bloqueados.
              </p>
            </div>
          </div>
          <Badge tone="gold">Modo manual</Badge>
        </div>
      </Card>
      <Tabs value={tab} onChange={setTab} options={[{ value: "mensagens", label: "Gerador de mensagens" }, { value: "campanhas", label: "Campanhas de WhatsApp" }, { value: "contatos", label: "Contatos e segmentos" }]} />
      {tab === "mensagens" && <Generator />}
      {tab === "campanhas" && <Campaigns />}
      {tab === "contatos" && <Contacts />}
    </div>
  );
}

/* ===================== Gerador ===================== */
function Generator() {
  const [purpose, setPurpose] = useState<keyof typeof WA_PURPOSES>("novidades");
  const [style, setStyle] = useState<keyof typeof WA_STYLES>("elegante");
  const [segment, setSegment] = useState<ContactSegment | "todos">("todos");
  const [ref, setRef] = useState<ProductRef>({});
  const ai = useAi<WhatsAppMessages>();
  const camps = useCollection("wa_campaigns");
  const toast = useToast();
  const run = () => ai.run({ action: "whatsapp", purpose, style, segment, ...cleanRef(ref) });

  const toCampaign = async (message: string) => {
    try {
      await camps.create({ name: `${WA_PURPOSES[purpose]} (${formatDateBR(todayISO())})`, segment, message, productName: ref.productName ?? "", status: "rascunho", scheduledDate: todayISO() });
      toast("Campanha de WhatsApp criada como rascunho. Veja na aba Campanhas.");
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[360px,1fr]">
      <Card title="Criar mensagem">
        <div className="space-y-3">
          <Field label="Objetivo">
            <Select value={purpose} onChange={(e) => setPurpose(e.target.value as keyof typeof WA_PURPOSES)}>
              {Object.entries(WA_PURPOSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <Field label="Estilo">
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(WA_STYLES).map(([k, v]) => (
                <button key={k} type="button" onClick={() => setStyle(k as keyof typeof WA_STYLES)} className={clsx("rounded-full border px-3 py-1 text-xs", style === k ? "border-rose-gold bg-rose-gold text-white" : "border-blush-200 text-ink-soft")}>{v}</button>
              ))}
            </div>
          </Field>
          <Field label="Segmento">
            <Select value={segment} onChange={(e) => setSegment(e.target.value as ContactSegment | "todos")}>
              <option value="todos">Todos com consentimento</option>
              {Object.entries(SEGMENTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <ProductPicker value={ref} onChange={setRef} />
          <Button className="w-full" variant="gold" size="lg" loading={ai.loading} icon={<Wand2 className="h-4 w-4" />} onClick={run}>Gerar mensagens</Button>
        </div>
      </Card>
      <div className="min-w-0 space-y-4">
        {ai.error && <ErrorBox message={ai.error} onRetry={run} />}
        {ai.loading && <Skeleton className="h-72" />}
        {!ai.loading && !ai.result && !ai.error && <EmptyState title="As mensagens aparecem aqui" text="Escolha objetivo, estilo e produto." />}
        {!ai.loading && ai.result && (
          <Card title={ai.result.data.title} action={<EngineBadge engine={ai.result.engine} />}>
            {ai.result.warning && <div className="mb-3"><Notice tone="warn">{ai.result.warning}</Notice></div>}
            <div className="space-y-3">
              {ai.result.data.variants.map((v, i) => (
                <div key={i} className="rounded-2xl bg-[#E7F7E9] p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <Badge tone="green">{v.label}</Badge>
                    <div className="flex gap-2">
                      <CopyButton text={v.message} />
                      <Button size="sm" variant="secondary" icon={<Send className="h-3.5 w-3.5" />} onClick={() => toCampaign(hasOptOut(v.message) ? v.message : v.message + OPT_OUT_LINE)}>Usar em campanha</Button>
                    </div>
                  </div>
                  <p className="prose-pre text-sm text-ink">{v.message}</p>
                  {!hasOptOut(v.message) && <p className="mt-2 text-xs text-amber-700">Sem opção de saída: ela será adicionada automaticamente ao usar em campanha.</p>}
                </div>
              ))}
            </div>
            <div className="mt-4">
              <p className="mb-1 text-xs font-medium uppercase tracking-wider text-ink-muted">Dicas de envio</p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-ink-soft">{ai.result.data.tips.map((t, i) => <li key={i}>{t}</li>)}</ul>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

/* ===================== Campanhas ===================== */
function Campaigns() {
  const camps = useCollection("wa_campaigns");
  const contacts = useCollection("contacts");
  const [editing, setEditing] = useState<WaCampaign | null>(null);
  const [creating, setCreating] = useState(false);
  const [sending, setSending] = useState<WaCampaign | null>(null);
  const toast = useToast();

  const recipients = (c: Pick<WaCampaign, "segment">) => contacts.items.filter((x) => (c.segment === "todos" || x.segment === c.segment));

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button icon={<Send className="h-4 w-4" />} onClick={() => setCreating(true)}>Nova campanha de WhatsApp</Button>
      </div>
      {camps.loading ? <Skeleton className="h-40" /> : camps.items.length === 0 ? (
        <EmptyState title="Nenhuma campanha de WhatsApp" text="Gere uma mensagem e clique em “Usar em campanha”, ou crie uma do zero." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {camps.items.map((c) => {
            const all = recipients(c);
            const ok = all.filter(canMessage);
            return (
              <Card key={c.id} title={c.name} subtitle={`${c.segment === "todos" ? "Todos os segmentos" : SEGMENTS[c.segment]}${c.scheduledDate ? ` · ${formatDateBR(c.scheduledDate)}` : ""}`} action={<StatusBadge s={c.status} />}>
                <p className="prose-pre line-clamp-5 rounded-xl bg-[#E7F7E9] p-3 text-sm">{c.message}</p>
                <p className="mt-2 text-xs text-ink-muted">
                  {ok.length} contato(s) podem receber · {all.length - ok.length} bloqueado(s) (sem consentimento, pediram para sair ou simulados) · {c.sentContactIds.length} enviado(s)
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setEditing(c)}>Editar</Button>
                  {c.status === "rascunho" && <ApproveButton c={c} onDone={() => camps.reload()} />}
                  {(c.status === "aprovada" || c.status === "em-envio-manual") && <Button size="sm" variant="gold" icon={<Send className="h-3.5 w-3.5" />} onClick={() => setSending(c)}>Enviar manualmente</Button>}
                  <Button size="sm" variant="ghost" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => camps.remove(c.id).catch((e) => toast(e.message, "error"))}>Excluir</Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      <WaCampaignModal open={creating || !!editing} initial={editing} onClose={() => { setCreating(false); setEditing(null); }} />
      {sending && <SendModal campaign={camps.items.find((x) => x.id === sending.id) ?? sending} contacts={recipients(sending)} onClose={() => setSending(null)} />}
    </div>
  );
}

function StatusBadge({ s }: { s: WaCampaign["status"] }) {
  const map = { rascunho: ["Rascunho", "neutral"], aprovada: ["Aprovada", "gold"], "em-envio-manual": ["Em envio", "blue"], concluida: ["Concluída", "green"] } as const;
  return <Badge tone={map[s][1]}>{map[s][0]}</Badge>;
}

function ApproveButton({ c, onDone }: { c: WaCampaign; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [check1, setCheck1] = useState(false);
  const [check2, setCheck2] = useState(false);
  const { update } = useCollection("wa_campaigns");
  const toast = useToast();
  const optOutOk = hasOptOut(c.message);
  return (
    <>
      <Button size="sm" icon={<ShieldCheck className="h-3.5 w-3.5" />} onClick={() => setOpen(true)}>Aprovar</Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Aprovar campanha de WhatsApp">
        <div className="space-y-3 text-sm">
          {!optOutOk && (
            <Notice tone="warn">
              A mensagem não tem opção para parar de receber.{" "}
              <button className="underline" onClick={async () => { await update(c.id, { message: c.message + OPT_OUT_LINE }); onDone(); }}>Adicionar automaticamente</button>
            </Notice>
          )}
          <label className="flex gap-2"><input type="checkbox" className="accent-rose-gold" checked={check1} onChange={(e) => setCheck1(e.target.checked)} /> Confirmo que só vou enviar para contatos que autorizaram receber mensagens da loja.</label>
          <label className="flex gap-2"><input type="checkbox" className="accent-rose-gold" checked={check2} onChange={(e) => setCheck2(e.target.checked)} /> Vou respeitar quem pedir para sair e seguir as políticas do WhatsApp (sem envio em massa automatizado não oficial).</label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button disabled={!check1 || !check2 || !optOutOk} onClick={async () => {
              try { await update(c.id, { status: "aprovada" }); toast("Campanha aprovada"); setOpen(false); } catch (e) { toast((e as Error).message, "error"); }
            }}>Aprovar</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

function SendModal({ campaign, contacts, onClose }: { campaign: WaCampaign; contacts: Contact[]; onClose: () => void }) {
  const { update } = useCollection("wa_campaigns");
  const toast = useToast();
  const sent = new Set(campaign.sentContactIds);
  const markSent = async (id: string) => {
    const ids = [...new Set([...campaign.sentContactIds, id])];
    const eligible = contacts.filter(canMessage).length;
    try {
      await update(campaign.id, { sentContactIds: ids, status: ids.length >= eligible ? "concluida" : "em-envio-manual" });
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  return (
    <Modal open onClose={onClose} title={`Enviar: ${campaign.name}`} wide>
      <Notice>Clique em <strong>Abrir no WhatsApp</strong>: a conversa abre com a mensagem pronta e personalizada. Você revisa e envia. Depois marque como enviada.</Notice>
      <ul className="mt-4 divide-y divide-blush-100">
        {contacts.map((c) => {
          const allowed = canMessage(c);
          const msg = campaign.message.replaceAll("[nome]", c.name.split(" ")[0]);
          const reason = c.source === "simulado" ? "contato simulado" : c.optOut ? "pediu para sair" : !c.optIn ? "sem consentimento" : "";
          return (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div>
                <p className="text-sm font-medium">{c.name}</p>
                <p className="text-xs text-ink-muted">{c.phone} · {SEGMENTS[c.segment]}</p>
              </div>
              {!allowed ? <Badge tone="red">Bloqueado: {reason}</Badge> : sent.has(c.id) ? (
                <Badge tone="green"><CheckCircle2 className="h-3 w-3" /> Enviada</Badge>
              ) : (
                <div className="flex gap-2">
                  <a href={`https://wa.me/${c.phone}?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700">
                    <ExternalLink className="h-3.5 w-3.5" /> Abrir no WhatsApp
                  </a>
                  <Button size="sm" variant="secondary" onClick={() => markSent(c.id)}>Marcar enviada</Button>
                </div>
              )}
            </li>
          );
        })}
        {contacts.length === 0 && <p className="py-4 text-sm text-ink-muted">Nenhum contato neste segmento.</p>}
      </ul>
    </Modal>
  );
}

function WaCampaignModal({ open, initial, onClose }: { open: boolean; initial: WaCampaign | null; onClose: () => void }) {
  const { create, update } = useCollection("wa_campaigns");
  const toast = useToast();
  const [form, setForm] = useState<Partial<WaCampaign>>({});
  const [lastId, setLastId] = useState<string | null | undefined>(undefined);
  if (open && lastId !== (initial?.id ?? null)) {
    setLastId(initial?.id ?? null);
    setForm(initial ?? { name: "", segment: "todos", message: "Oi, [nome]! " + OPT_OUT_LINE.trim(), scheduledDate: todayISO() });
  }
  if (!open && lastId !== undefined) setLastId(undefined);
  return (
    <Modal open={open} onClose={onClose} title={initial ? "Editar campanha de WhatsApp" : "Nova campanha de WhatsApp"}>
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        try {
          const data = { name: form.name, segment: form.segment, message: form.message, scheduledDate: form.scheduledDate, productName: form.productName ?? "" };
          if (initial) await update(initial.id, { ...data, status: initial.status === "rascunho" ? "rascunho" : hasOptOut(form.message ?? "") ? initial.status : "rascunho" });
          else await create({ ...data, status: "rascunho" });
          toast("Campanha salva");
          onClose();
        } catch (err) { toast((err as Error).message, "error"); }
      }}>
        <Field label="Nome"><Input required value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Segmento">
            <Select value={form.segment} onChange={(e) => setForm({ ...form, segment: e.target.value as WaCampaign["segment"] })}>
              <option value="todos">Todos</option>
              {Object.entries(SEGMENTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <Field label="Data planejada"><Input type="date" value={form.scheduledDate ?? ""} onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })} /></Field>
        </div>
        <Field label="Mensagem" hint="Use [nome] para personalizar. A opção de sair é obrigatória para aprovar.">
          <Textarea rows={7} required value={form.message ?? ""} onChange={(e) => setForm({ ...form, message: e.target.value })} />
        </Field>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button><Button type="submit">Salvar</Button></div>
      </form>
    </Modal>
  );
}

/* ===================== Contatos ===================== */
function Contacts() {
  const { items, loading, remove, update } = useCollection("contacts");
  const [modal, setModal] = useState<Contact | "new" | null>(null);
  const [filter, setFilter] = useState<ContactSegment | "todos">("todos");
  const toast = useToast();
  const list = useMemo(() => items.filter((c) => filter === "todos" || c.segment === filter).sort((a, b) => a.name.localeCompare(b.name)), [items, filter]);
  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    items.forEach((c) => canMessage(c) && (m[c.segment] = (m[c.segment] ?? 0) + 1));
    return m;
  }, [items]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {(Object.keys(SEGMENTS) as ContactSegment[]).map((s) => (
          <button key={s} onClick={() => setFilter(filter === s ? "todos" : s)} className={clsx("rounded-2xl border p-3 text-left transition", filter === s ? "border-rose-gold bg-blush-50" : "border-blush-100 bg-white")}>
            <p className="text-[11px] text-ink-muted">{SEGMENTS[s]}</p>
            <p className="font-serif text-xl">{counts[s] ?? 0}</p>
            <p className="text-[10px] text-ink-muted">com consentimento</p>
          </button>
        ))}
      </div>
      <Card title="Contatos" subtitle="Segmentos para campanhas de WhatsApp. O CRM completo chega na Fase 2." action={<Button size="sm" icon={<UserPlus className="h-4 w-4" />} onClick={() => setModal("new")}>Novo contato</Button>}>
        {loading ? <Skeleton className="h-40" /> : list.length === 0 ? <EmptyState icon={<Users className="h-6 w-6" />} title="Nenhum contato" text="Cadastre clientes que autorizaram receber mensagens." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-[11px] uppercase tracking-wider text-ink-muted"><tr><th className="py-2">Nome</th><th>WhatsApp</th><th>Segmento</th><th>Consentimento</th><th>Última compra</th><th></th></tr></thead>
              <tbody className="divide-y divide-blush-100">
                {list.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2"><span className="flex items-center gap-1.5">{c.name} {c.source === "simulado" && <SourceBadge source="simulado" />}</span></td>
                    <td className="text-ink-muted">{c.phone}</td>
                    <td><Badge>{SEGMENTS[c.segment]}</Badge></td>
                    <td>{c.optOut ? <Badge tone="red">Pediu para sair</Badge> : c.optIn ? <Badge tone="green">Autorizado</Badge> : <Badge tone="gold">Sem consentimento</Badge>}</td>
                    <td className="text-ink-muted">{c.lastPurchase ? formatDateBR(c.lastPurchase) : "—"}</td>
                    <td className="text-right">
                      <div className="flex justify-end gap-1">
                        {!c.optOut && <Button size="sm" variant="ghost" onClick={() => update(c.id, { optOut: true }).catch((e) => toast(e.message, "error"))}>Registrar SAIR</Button>}
                        <Button size="sm" variant="ghost" onClick={() => setModal(c)}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button size="sm" variant="ghost" onClick={() => remove(c.id).catch((e) => toast(e.message, "error"))}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {modal && <ContactModal initial={modal === "new" ? null : modal} onClose={() => setModal(null)} />}
    </div>
  );
}

function ContactModal({ initial, onClose }: { initial: Contact | null; onClose: () => void }) {
  const { create, update } = useCollection("contacts");
  const toast = useToast();
  const [f, setF] = useState<Partial<Contact>>(initial ?? { name: "", phone: "", segment: "novo", optIn: false, optOut: false, origin: "", notes: "", lastPurchase: "", totalSpent: 0, purchases: 0 });
  return (
    <Modal open onClose={onClose} title={initial ? "Editar contato" : "Novo contato"}>
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        const data = { ...f, optInDate: f.optIn ? f.optInDate || todayISO() : "" };
        try {
          if (initial) await update(initial.id, data); else await create(data);
          toast("Contato salvo");
          onClose();
        } catch (err) { toast((err as Error).message, "error"); }
      }}>
        <Field label="Nome"><Input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="WhatsApp (com DDD)" hint="Ex.: 11 98765-4321"><Input required inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label="Segmento">
            <Select value={f.segment} onChange={(e) => setF({ ...f, segment: e.target.value as ContactSegment })}>
              {Object.entries(SEGMENTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <Field label="Última compra"><Input type="date" value={f.lastPurchase ?? ""} onChange={(e) => setF({ ...f, lastPurchase: e.target.value })} /></Field>
          <Field label="Origem"><Input value={f.origin ?? ""} onChange={(e) => setF({ ...f, origin: e.target.value })} placeholder="Instagram, loja, indicação..." /></Field>
        </div>
        <label className="flex gap-2 rounded-xl bg-blush-50 p-3 text-sm"><input type="checkbox" className="accent-rose-gold" checked={!!f.optIn} onChange={(e) => setF({ ...f, optIn: e.target.checked })} /> A cliente autorizou receber mensagens da loja pelo WhatsApp.</label>
        {initial && <label className="flex gap-2 text-sm"><input type="checkbox" className="accent-rose-gold" checked={!!f.optOut} onChange={(e) => setF({ ...f, optOut: e.target.checked })} /> Pediu para não receber mais mensagens.</label>}
        <Field label="Observações"><Textarea value={f.notes ?? ""} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button><Button type="submit">Salvar</Button></div>
      </form>
    </Modal>
  );
}
