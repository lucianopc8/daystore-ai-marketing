"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { UserPlus, Wand2, ShoppingBag, Pencil, Trash2, History, MessageCircle, Upload, ArrowRight, Users, Search } from "lucide-react";
import { useAi, useCollection } from "@/lib/client/api";
import { brl, formatDateBR, todayISO } from "@/lib/metrics";
import { STAGES, CRM_RULES, nextAction, normalizeContact, parseImport, segmentFor, suggestedStage } from "@/lib/crm";
import { canMessage, waLink, SEGMENTS } from "@/lib/whatsapp";
import type { CrmPlan } from "@/lib/ai/schemas";
import type { Contact, ContactStage } from "@/lib/schemas";
import { Badge, Button, CopyButton, EmptyState, EngineBadge, ErrorBox, Field, Input, Modal, Notice, PageHeader, Select, Skeleton, SourceBadge, Textarea, useToast } from "@/components/ui";

const URGENCY = { alta: { label: "Urgente", tone: "red" }, media: { label: "Esta semana", tone: "gold" }, baixa: { label: "Quando puder", tone: "neutral" } } as const;

export default function CrmPage() {
  const today = todayISO();
  const contacts = useCollection("contacts");
  const toast = useToast();
  const [stage, setStage] = useState<ContactStage | "todos">("todos");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<Contact | "new" | null>(null);
  const [buy, setBuy] = useState<Contact | null>(null);
  const [hist, setHist] = useState<Contact | null>(null);
  const [planOpen, setPlanOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const all = useMemo(() => contacts.items.map(normalizeContact), [contacts.items]);
  const counts = useMemo(() => {
    const m = {} as Record<ContactStage, number>;
    all.forEach((c) => (m[c.stage] = (m[c.stage] ?? 0) + 1));
    return m;
  }, [all]);
  const toReclassify = all.filter((c) => suggestedStage(c, today) !== c.stage);
  const list = all
    .filter((c) => stage === "todos" || c.stage === stage)
    .filter((c) => `${c.name} ${c.phone} ${c.interest} ${c.origin}`.toLowerCase().includes(q.toLowerCase()))
    .map((c) => ({ c, next: nextAction(c, today) }))
    .sort((a, b) => "alta media baixa".indexOf(a.next.urgency) - "alta media baixa".indexOf(b.next.urgency) || a.c.name.localeCompare(b.c.name));

  const applyStage = async (c: Contact, s: ContactStage) => {
    await contacts.update(c.id, { stage: s, segment: segmentFor(c, s, today) });
  };
  const applyAll = async () => {
    try {
      for (const c of toReclassify) await applyStage(c, suggestedStage(c, today));
      toast(`${toReclassify.length} contato(s) reclassificado(s)`);
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clientes / CRM"
        subtitle="Clientes e leads organizados por estágio, com a próxima ação sugerida para cada uma."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={<Upload className="h-4 w-4" />} onClick={() => setImportOpen(true)}>Importar</Button>
            <Button variant="secondary" icon={<Wand2 className="h-4 w-4" />} onClick={() => setPlanOpen(true)}>Plano por grupo</Button>
            <Button icon={<UserPlus className="h-4 w-4" />} onClick={() => setEdit("new")}>Novo contato</Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StageCard active={stage === "todos"} label="Todos" value={all.length} onClick={() => setStage("todos")} />
        {(Object.keys(STAGES) as ContactStage[]).map((s) => (
          <StageCard key={s} active={stage === s} label={STAGES[s].label} value={counts[s] ?? 0} onClick={() => setStage(stage === s ? "todos" : s)} />
        ))}
      </div>

      {toReclassify.length > 0 && (
        <Notice>
          <span className="flex flex-wrap items-center justify-between gap-2">
            <span>{toReclassify.length} contato(s) mudaram de estágio pelas compras registradas (VIP: a partir de {brl(CRM_RULES.vipSpent)} ou {CRM_RULES.vipPurchases} compras; inativo: mais de {CRM_RULES.inactiveDays} dias sem comprar).</span>
            <Button size="sm" variant="secondary" onClick={applyAll}>Atualizar estágios</Button>
          </span>
        </Notice>
      )}

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        <Input placeholder="Buscar por nome, telefone, interesse..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
      </div>

      {contacts.error && <ErrorBox message={contacts.error} onRetry={contacts.reload} />}
      {contacts.loading ? <Skeleton className="h-64" /> : list.length === 0 ? (
        <EmptyState icon={<Users className="h-8 w-8" />} title={all.length ? "Ninguém neste filtro" : "Nenhum contato ainda"} text={all.length ? "Troque o estágio ou a busca." : "Cadastre clientes e leads (ou importe uma lista) para receber a próxima ação de cada uma."} action={!all.length ? <Button onClick={() => setEdit("new")}>Cadastrar contato</Button> : undefined} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map(({ c, next }) => {
            const sug = suggestedStage(c, today);
            const ok = canMessage(c);
            return (
              <div key={c.id} className="flex flex-col rounded-2xl border border-blush-100 bg-white p-4 shadow-soft" data-testid="crm-card">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{c.name}</p>
                    <p className="text-xs text-ink-muted">{c.phone}{c.origin && ` · ${c.origin}`}</p>
                  </div>
                  <Badge tone={STAGES[c.stage].tone}>{STAGES[c.stage].label}</Badge>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {c.source === "simulado" && <SourceBadge source="simulado" />}
                  {c.optOut ? <Badge tone="red">Pediu para sair</Badge> : c.optIn ? <Badge tone="green">WhatsApp autorizado</Badge> : <Badge tone="gold">Sem consentimento</Badge>}
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-blush-50 p-2"><dt className="text-[10px] text-ink-muted">Compras</dt><dd className="font-serif text-lg">{c.purchases}</dd></div>
                  <div className="rounded-xl bg-blush-50 p-2"><dt className="text-[10px] text-ink-muted">Gasto</dt><dd className="font-serif text-lg">{brl(c.totalSpent)}</dd></div>
                  <div className="rounded-xl bg-blush-50 p-2"><dt className="text-[10px] text-ink-muted">Última</dt><dd className="text-sm font-medium leading-7">{c.lastPurchase ? formatDateBR(c.lastPurchase).slice(0, 5) : "—"}</dd></div>
                </dl>
                {(c.interest || c.productsViewed.length > 0) && (
                  <p className="mt-2 text-xs text-ink-soft">
                    {c.interest && <><strong>Interesse:</strong> {c.interest}. </>}
                    {c.productsViewed.length > 0 && <><strong>Viu:</strong> {c.productsViewed.slice(0, 3).join(", ")}</>}
                  </p>
                )}
                <div className="mt-3 rounded-xl border border-rose-gold/30 bg-gradient-to-br from-blush-50 to-white p-3">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-rose-deep">Próxima ação · {next.channel}</p>
                    <Badge tone={URGENCY[next.urgency].tone}>{URGENCY[next.urgency].label}</Badge>
                  </div>
                  <p className="text-sm text-ink-soft">{next.action}</p>
                  {!ok && next.channel === "Instagram" && !c.optOut && <p className="mt-1 text-[11px] text-ink-muted">Sem autorização para WhatsApp: fale pelo direct ou na loja.</p>}
                </div>
                {sug !== c.stage && (
                  <button onClick={() => applyStage(c, sug).catch((e) => toast(e.message, "error"))} className="mt-2 flex items-center gap-1 text-left text-xs text-rose-deep hover:underline">
                    Sugestão: mover para {STAGES[sug].label} <ArrowRight className="h-3 w-3" />
                  </button>
                )}
                <div className="mt-auto flex flex-wrap items-center justify-end gap-1 pt-3">
                  {ok && (
                    <a href={waLink(c.phone)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700">
                      <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                    </a>
                  )}
                  <Button size="sm" variant="secondary" icon={<ShoppingBag className="h-3.5 w-3.5" />} onClick={() => setBuy(c)}>Compra</Button>
                  <Button size="sm" variant="ghost" aria-label="Histórico" onClick={() => setHist(c)}><History className="h-3.5 w-3.5" /></Button>
                  <Button size="sm" variant="ghost" aria-label="Editar" onClick={() => setEdit(c)}><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button size="sm" variant="ghost" aria-label="Excluir" onClick={() => { if (window.confirm(`Excluir ${c.name}?`)) contacts.remove(c.id).catch((e) => toast(e.message, "error")); }}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {edit && <ContactModal initial={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
      {buy && <PurchaseModal contact={buy} onClose={() => setBuy(null)} />}
      {hist && <HistoryModal contact={hist} onClose={() => setHist(null)} />}
      {planOpen && <PlanModal onClose={() => setPlanOpen(false)} />}
      {importOpen && <ImportModal onClose={() => setImportOpen(false)} />}
    </div>
  );
}

function StageCard({ active, label, value, onClick }: { active: boolean; label: string; value: number; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-pressed={active} className={clsx("rounded-2xl border p-3 text-left transition", active ? "border-rose-gold bg-blush-50" : "border-blush-100 bg-white hover:border-rose-gold/50")}>
      <p className="text-[11px] text-ink-muted">{label}</p>
      <p className="font-serif text-2xl">{value}</p>
    </button>
  );
}

function ContactModal({ initial, onClose }: { initial: Contact | null; onClose: () => void }) {
  const { create, update } = useCollection("contacts");
  const toast = useToast();
  const today = todayISO();
  const base = initial ? normalizeContact(initial) : null;
  const [f, setF] = useState<Partial<Contact>>(base ?? { name: "", phone: "", stage: "lead-novo", optIn: false, optOut: false, origin: "", interest: "", productsViewed: [], notes: "" });
  const [viewed, setViewed] = useState((base?.productsViewed ?? []).join(", "));
  const [saving, setSaving] = useState(false);
  return (
    <Modal open onClose={onClose} title={initial ? "Editar contato" : "Novo contato"}>
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        const stage = (f.stage ?? "lead-novo") as ContactStage;
        const productsViewed = viewed.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 50);
        const data = { ...f, productsViewed, segment: segmentFor({ ...(base ?? {}), ...f } as Contact, stage, today), optInDate: f.optIn ? f.optInDate || today : "" };
        try {
          if (initial) await update(initial.id, data); else await create({ ...data, source: "manual" });
          toast("Contato salvo");
          onClose();
        } catch (err) {
          toast((err as Error).message, "error");
          setSaving(false);
        }
      }}>
        <Field label="Nome"><Input required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="WhatsApp (com DDD)" hint="Ex.: 11 98765-4321"><Input required inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label="Estágio">
            <Select value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value as ContactStage })}>
              {Object.entries(STAGES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </Select>
          </Field>
          <Field label="Origem"><Input value={f.origin ?? ""} maxLength={60} onChange={(e) => setF({ ...f, origin: e.target.value })} placeholder="Instagram, loja, indicação..." /></Field>
          <Field label="Interesse"><Input value={f.interest ?? ""} maxLength={200} onChange={(e) => setF({ ...f, interest: e.target.value })} placeholder="Ex.: brincos dourados para festa" /></Field>
        </div>
        <Field label="Produtos que viu ou perguntou" hint="Separe por vírgula"><Input value={viewed} onChange={(e) => setViewed(e.target.value)} /></Field>
        <label className="flex gap-2 rounded-xl bg-blush-50 p-3 text-sm"><input type="checkbox" className="accent-rose-gold" checked={!!f.optIn} onChange={(e) => setF({ ...f, optIn: e.target.checked })} /> A cliente autorizou receber mensagens da loja pelo WhatsApp.</label>
        {initial && <label className="flex gap-2 text-sm"><input type="checkbox" className="accent-rose-gold" checked={!!f.optOut} onChange={(e) => setF({ ...f, optOut: e.target.checked })} /> Pediu para não receber mais mensagens.</label>}
        <Field label="Observações"><Textarea value={f.notes ?? ""} maxLength={1000} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        <p className="text-[11px] text-ink-muted">Compras são registradas pelo botão “Compra” no cartão da cliente.</p>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button><Button type="submit" loading={saving}>Salvar</Button></div>
      </form>
    </Modal>
  );
}

function PurchaseModal({ contact, onClose }: { contact: Contact; onClose: () => void }) {
  const { update } = useCollection("contacts");
  const products = useCollection("products");
  const toast = useToast();
  const today = todayISO();
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState("");
  const [product, setProduct] = useState("");
  const [saving, setSaving] = useState(false);
  return (
    <Modal open onClose={onClose} title={`Registrar compra · ${contact.name}`}>
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        const value = Number(amount.replace(/\./g, "").replace(",", ".")) || 0;
        if (value <= 0) return toast("Informe o valor da compra.", "error");
        setSaving(true);
        const c = normalizeContact(contact);
        const purchaseLog = [...c.purchaseLog, { date, amount: value, product: product.trim().slice(0, 120) }].sort((a, b) => a.date.localeCompare(b.date)).slice(-500);
        const next = {
          ...c,
          purchaseLog,
          purchases: c.purchases + 1,
          totalSpent: Math.round((c.totalSpent + value) * 100) / 100,
          lastPurchase: !c.lastPurchase || date > c.lastPurchase ? date : c.lastPurchase,
          productsBought: product.trim() && !c.productsBought.includes(product.trim()) ? [...c.productsBought, product.trim()] : c.productsBought,
        };
        const stage = suggestedStage(next, today);
        try {
          await update(c.id, { purchaseLog: next.purchaseLog, purchases: next.purchases, totalSpent: next.totalSpent, lastPurchase: next.lastPurchase, productsBought: next.productsBought, stage, segment: segmentFor(next, stage, today) });
          toast(stage !== c.stage ? `Compra registrada. ${c.name.split(" ")[0]} agora é ${STAGES[stage].label}.` : "Compra registrada");
          onClose();
        } catch (err) {
          toast((err as Error).message, "error");
          setSaving(false);
        }
      }}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Data"><Input type="date" required max={today} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Valor (R$)"><Input required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ""))} placeholder="129,90" /></Field>
        </div>
        <Field label="Produto (opcional)"><Input list="crm-products" value={product} maxLength={120} onChange={(e) => setProduct(e.target.value)} /></Field>
        <datalist id="crm-products">{products.items.map((p) => <option key={p.id} value={p.name} />)}</datalist>
        <p className="text-[11px] text-ink-muted">O total gasto, a última compra e o estágio são atualizados automaticamente. O estoque do produto não muda (ajuste em Produtos).</p>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button><Button type="submit" loading={saving}>Registrar</Button></div>
      </form>
    </Modal>
  );
}

function HistoryModal({ contact, onClose }: { contact: Contact; onClose: () => void }) {
  const c = normalizeContact(contact);
  const log = [...c.purchaseLog].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <Modal open onClose={onClose} title={`Histórico · ${c.name}`}>
      <div className="space-y-4 text-sm">
        <div className="grid grid-cols-2 gap-2 text-xs text-ink-muted">
          <p>Cliente desde: {c.createdAt ? formatDateBR(c.createdAt.slice(0, 10)) : "—"}</p>
          <p>Segmento WhatsApp: {SEGMENTS[c.segment]}</p>
          {c.optInDate && <p>Autorizou mensagens em {formatDateBR(c.optInDate)}</p>}
          {c.productsBought.length > 0 && <p className="col-span-2">Já comprou: {c.productsBought.join(", ")}</p>}
        </div>
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-ink-muted">Compras registradas</p>
          {log.length === 0 ? (
            <p className="text-ink-muted">{c.purchases > 0 ? `${c.purchases} compra(s) anteriores ao CRM, sem detalhes.` : "Nenhuma compra registrada."}</p>
          ) : (
            <ul className="divide-y divide-blush-100">
              {log.map((p, i) => <li key={i} className="flex justify-between gap-2 py-1.5"><span>{formatDateBR(p.date)} · {p.product || "Compra"}</span><strong>{brl(p.amount)}</strong></li>)}
            </ul>
          )}
        </div>
        {c.notes && <div><p className="mb-1 text-xs font-medium uppercase tracking-wider text-ink-muted">Observações</p><p className="prose-pre text-ink-soft">{c.notes}</p></div>}
        <p className="text-[11px] text-ink-muted">O histórico de mensagens fica no próprio WhatsApp enquanto a API oficial não estiver conectada.</p>
      </div>
    </Modal>
  );
}

function PlanModal({ onClose }: { onClose: () => void }) {
  const ai = useAi<CrmPlan>();
  const { run } = ai;
  useEffect(() => {
    void run({ action: "crm-plan" });
  }, [run]);
  return (
    <Modal open onClose={onClose} title="Plano de ação por grupo" wide>
      {ai.error && <ErrorBox message={ai.error} onRetry={() => ai.run({ action: "crm-plan" })} />}
      {ai.loading && <Skeleton className="h-64" />}
      {ai.result && !ai.loading && (
        <div className="space-y-3">
          <div className="flex justify-end"><EngineBadge engine={ai.result.engine} /></div>
          {ai.result.warning && <Notice tone="warn">{ai.result.warning}</Notice>}
          {ai.result.data.groups.map((g, i) => (
            <div key={i} className="rounded-xl border border-blush-100 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">{g.stage}</p>
                <Badge>{g.count} contato(s)</Badge>
              </div>
              <p className="mt-1 text-sm text-ink-soft">{g.action}</p>
              <div className="mt-2 rounded-xl bg-[#E7F7E9] p-3">
                <p className="prose-pre text-sm">{g.message}</p>
                <div className="mt-2"><CopyButton text={g.message} /></div>
              </div>
            </div>
          ))}
          <p className="text-xs text-ink-muted">Para enviar, crie uma campanha na <Link href="/whatsapp" className="text-rose-deep underline">Central de WhatsApp</Link>: ela só inclui quem autorizou e exige a opção de sair.</p>
        </div>
      )}
    </Modal>
  );
}

function ImportModal({ onClose }: { onClose: () => void }) {
  const { items, create } = useCollection("contacts");
  const toast = useToast();
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const parsed = parseImport(text);
  const existing = new Set(items.map((c) => c.phone));
  const fresh = parsed.ok.filter((c, i) => !existing.has(c.phone) && parsed.ok.findIndex((x) => x.phone === c.phone) === i);
  return (
    <Modal open onClose={onClose} title="Importar contatos">
      <div className="space-y-3">
        <Field label="Cole a lista (uma pessoa por linha)" hint="Formato: Nome; WhatsApp com DDD. Pode colar direto de uma planilha.">
          <Textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Ana Souza; 11 98765-4321\nBruna Lima; 21 99876-5432"} />
        </Field>
        {text && <p className="text-xs text-ink-muted">{fresh.length} novo(s) para importar{parsed.ok.length - fresh.length > 0 && `, ${parsed.ok.length - fresh.length} já cadastrado(s) ou repetido(s)`}{parsed.bad.length > 0 && `, ${parsed.bad.length} linha(s) inválida(s)`}.</p>}
        <Notice tone="warn">Os contatos importados entram <strong>sem autorização</strong> para WhatsApp. Marque a autorização só de quem realmente concordou em receber mensagens.</Notice>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button loading={saving} disabled={!fresh.length} onClick={async () => {
            setSaving(true);
            try {
              await create(fresh.map((c) => ({ ...c, stage: "lead-novo" as const, segment: "novo" as const, optIn: false, origin: "Importação", source: "manual" as const })));
              toast(`${fresh.length} contato(s) importado(s)`);
              onClose();
            } catch (e) {
              toast((e as Error).message, "error");
              setSaving(false);
            }
          }}>Importar {fresh.length || ""}</Button>
        </div>
      </div>
    </Modal>
  );
}
