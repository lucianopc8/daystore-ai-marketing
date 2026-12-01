"use client";
import { useMemo, useState } from "react";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, Plus, Wand2, Trash2 } from "lucide-react";
import { useAi, useCollection } from "@/lib/client/api";
import { MONTHS, WEEKDAYS, addDays, formatDateBR, parseISO, todayISO, toISO } from "@/lib/metrics";
import type { CalendarItem, CalendarKind, CalendarStatus } from "@/lib/schemas";
import type { CalendarPlan } from "@/lib/ai/schemas";
import { KIND_INFO, STATUS_INFO } from "@/components/calendar-meta";
import { Badge, Button, EngineBadge, ErrorBox, Field, Input, Modal, Notice, PageHeader, Select, Skeleton, Tabs, Textarea, useToast } from "@/components/ui";

const weekStart = (d: string) => {
  const wd = parseISO(d).getUTCDay();
  return addDays(d, wd === 0 ? -6 : 1 - wd);
};

export default function CalendarPage() {
  const today = todayISO();
  const [view, setView] = useState<"mes" | "semana">("mes");
  const [cursor, setCursor] = useState(today);
  const [statusFilter, setStatusFilter] = useState<CalendarStatus | "todos">("todos");
  const { items, loading } = useCollection("calendar");
  const [editing, setEditing] = useState<CalendarItem | { date: string } | null>(null);
  const [aiOpen, setAiOpen] = useState(false);

  const days = useMemo(() => {
    if (view === "semana") {
      const s = weekStart(cursor);
      return Array.from({ length: 7 }, (_, i) => addDays(s, i));
    }
    const first = `${cursor.slice(0, 7)}-01`;
    const s = weekStart(first);
    const last = parseISO(first);
    last.setUTCMonth(last.getUTCMonth() + 1, 0);
    const end = toISO(last);
    const out: string[] = [];
    for (let d = s; d <= end || out.length % 7 !== 0; d = addDays(d, 1)) out.push(d);
    return out;
  }, [view, cursor]);

  const byDay = useMemo(() => {
    const m = new Map<string, CalendarItem[]>();
    items
      .filter((i) => statusFilter === "todos" || i.status === statusFilter)
      .sort((a, b) => (a.time || "99").localeCompare(b.time || "99"))
      .forEach((i) => m.set(i.date, [...(m.get(i.date) ?? []), i]));
    return m;
  }, [items, statusFilter]);

  const move = (dir: number) => {
    if (view === "semana") setCursor(addDays(cursor, dir * 7));
    else {
      const d = parseISO(`${cursor.slice(0, 7)}-01`);
      d.setUTCMonth(d.getUTCMonth() + dir);
      setCursor(toISO(d));
    }
  };
  const title = view === "mes" ? `${MONTHS[Number(cursor.slice(5, 7)) - 1]} ${cursor.slice(0, 4)}` : `Semana de ${formatDateBR(days[0]).slice(0, 5)} a ${formatDateBR(days[6]).slice(0, 5)}`;
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    items.filter((i) => days.includes(i.date)).forEach((i) => (c[i.status] = (c[i.status] ?? 0) + 1));
    return c;
  }, [items, days]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Calendário de Marketing"
        subtitle="Planeje posts, Stories, Reels, campanhas, promoções, anúncios e ações no WhatsApp, e acompanhe cada conteúdo da ideia ao resultado."
        actions={
          <>
            <Button variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setEditing({ date: today })}>Adicionar</Button>
            <Button variant="gold" icon={<Wand2 className="h-4 w-4" />} onClick={() => setAiOpen(true)}>Montar com IA</Button>
          </>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => move(-1)} aria-label="Anterior"><ChevronLeft className="h-4 w-4" /></Button>
          <Button size="sm" variant="secondary" onClick={() => setCursor(today)}>Hoje</Button>
          <Button size="sm" variant="secondary" onClick={() => move(1)} aria-label="Próximo"><ChevronRight className="h-4 w-4" /></Button>
          <h2 className="ml-2 font-serif text-lg capitalize">{title}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as CalendarStatus | "todos")} className="!w-auto">
            <option value="todos">Todos os status</option>
            {Object.entries(STATUS_INFO).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
          <Tabs value={view} onChange={setView} options={[{ value: "mes", label: "Mensal" }, { value: "semana", label: "Semanal" }]} />
        </div>
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        {Object.entries(STATUS_INFO).map(([k, v]) => <Badge key={k} tone={v.tone}>{v.label}: {counts[k] ?? 0}</Badge>)}
        <span className="mx-1 hidden h-4 w-px bg-blush-200 sm:block" />
        {Object.entries(KIND_INFO).map(([k, v]) => (
          <span key={k} className="flex items-center gap-1 text-ink-muted"><span className={clsx("h-2 w-2 rounded-full", v.dot)} />{v.label}</span>
        ))}
      </div>

      {loading ? <Skeleton className="h-[500px]" /> : view === "mes" ? (
        <div className="overflow-hidden rounded-2xl border border-blush-100 bg-white shadow-soft">
          <div className="grid grid-cols-7 border-b border-blush-100 bg-blush-50 text-center text-[11px] font-medium uppercase tracking-wider text-ink-muted">
            {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((d) => <div key={d} className="py-2">{d}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {days.map((d) => {
              const list = byDay.get(d) ?? [];
              const outside = d.slice(0, 7) !== cursor.slice(0, 7);
              return (
                <div key={d} className={clsx("min-h-[72px] border-b border-r border-blush-100 p-1 sm:min-h-[110px] sm:p-1.5", outside && "bg-champagne-50/50")}>
                  <button onClick={() => setEditing({ date: d })} className={clsx("mb-1 flex h-6 w-6 items-center justify-center rounded-full text-xs", d === today ? "bg-rose-gold text-white" : outside ? "text-ink-muted/50" : "text-ink-soft hover:bg-blush-100")} aria-label={`Adicionar em ${formatDateBR(d)}`}>
                    {Number(d.slice(8))}
                  </button>
                  <div className="space-y-0.5">
                    {list.slice(0, 3).map((i) => (
                      <button key={i.id} onClick={() => setEditing(i)} className={clsx("block w-full truncate rounded-md px-1 py-0.5 text-left text-[10px] sm:text-[11px]", KIND_INFO[i.kind].chip, i.status === "publicado" || i.status === "analisado" ? "opacity-60" : "")} title={i.title}>
                        <span className="hidden sm:inline">{i.time && `${i.time} `}</span>{i.title}
                      </button>
                    ))}
                    {list.length > 3 && <button onClick={() => { setView("semana"); setCursor(d); }} className="text-[10px] text-rose-deep">+{list.length - 3} mais</button>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-7">
          {days.map((d) => {
            const list = byDay.get(d) ?? [];
            return (
              <div key={d} className={clsx("rounded-2xl border bg-white p-3 shadow-soft", d === today ? "border-rose-gold" : "border-blush-100")}>
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-ink-muted">{WEEKDAYS[parseISO(d).getUTCDay()]}</p>
                    <p className="font-serif text-lg">{formatDateBR(d).slice(0, 5)}</p>
                  </div>
                  <button onClick={() => setEditing({ date: d })} className="rounded-lg p-1 text-ink-muted hover:bg-blush-50" aria-label="Adicionar"><Plus className="h-4 w-4" /></button>
                </div>
                <div className="space-y-2">
                  {list.length === 0 && <p className="text-xs text-ink-muted">Livre</p>}
                  {list.map((i) => (
                    <button key={i.id} onClick={() => setEditing(i)} className="block w-full rounded-xl border border-blush-100 p-2 text-left hover:bg-blush-50">
                      <div className="flex items-center justify-between gap-1">
                        <span className={clsx("rounded px-1.5 py-0.5 text-[10px]", KIND_INFO[i.kind].chip)}>{KIND_INFO[i.kind].label}</span>
                        <span className="text-[10px] text-ink-muted">{i.time}</span>
                      </div>
                      <p className="mt-1 text-xs font-medium leading-snug">{i.title}</p>
                      <Badge tone={STATUS_INFO[i.status].tone} className="mt-1">{STATUS_INFO[i.status].label}</Badge>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && <ItemModal value={editing} onClose={() => setEditing(null)} />}
      <AiPlanModal open={aiOpen} onClose={() => setAiOpen(false)} />
    </div>
  );
}

function ItemModal({ value, onClose }: { value: CalendarItem | { date: string }; onClose: () => void }) {
  const isEdit = "id" in value;
  const { create, update, remove } = useCollection("calendar");
  const products = useCollection("products");
  const campaigns = useCollection("campaigns");
  const toast = useToast();
  const [f, setF] = useState<Partial<CalendarItem>>(isEdit ? value : { date: value.date, time: "12:00", kind: "post", title: "", description: "", status: "ideia", productId: null, campaignId: null });
  return (
    <Modal open onClose={onClose} title={isEdit ? "Editar conteúdo" : `Novo conteúdo · ${formatDateBR(value.date)}`}>
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        try {
          if (isEdit) await update(value.id, f); else await create({ ...f, origin: "manual" });
          toast("Salvo no calendário");
          onClose();
        } catch (err) { toast((err as Error).message, "error"); }
      }}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tipo"><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as CalendarKind })}>{Object.entries(KIND_INFO).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
          <Field label="Status"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as CalendarStatus })}>{Object.entries(STATUS_INFO).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
          <Field label="Data"><Input type="date" required value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="Horário"><Input type="time" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
        </div>
        <Field label="Título"><Input required minLength={2} maxLength={160} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="Descrição / roteiro"><Textarea rows={5} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Produto"><Select value={f.productId ?? ""} onChange={(e) => setF({ ...f, productId: e.target.value || null })}><option value="">Nenhum</option>{products.items.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
          <Field label="Campanha"><Select value={f.campaignId ?? ""} onChange={(e) => setF({ ...f, campaignId: e.target.value || null })}><option value="">Nenhuma</option>{campaigns.items.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        </div>
        {(f.status === "publicado" || f.status === "analisado") && (
          <div className="rounded-xl border border-blush-100 bg-blush-50/50 p-3">
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-ink-muted">Resultado deste conteúdo (manual)</p>
            <div className="grid grid-cols-3 gap-2">
              <Field label="Visualizações"><Input inputMode="numeric" value={String(f.resultViews ?? 0)} onChange={(e) => setF({ ...f, resultViews: Math.max(0, Math.round(Number(e.target.value.replace(/\D/g, "")) || 0)) })} /></Field>
              <Field label="Interações"><Input inputMode="numeric" value={String(f.resultEngagement ?? 0)} onChange={(e) => setF({ ...f, resultEngagement: Math.max(0, Math.round(Number(e.target.value.replace(/\D/g, "")) || 0)) })} /></Field>
              <Field label="Vendas"><Input inputMode="numeric" value={String(f.resultSales ?? 0)} onChange={(e) => setF({ ...f, resultSales: Math.max(0, Math.round(Number(e.target.value.replace(/\D/g, "")) || 0)) })} /></Field>
            </div>
            <Field label="Observações" className="mt-2"><Input maxLength={500} value={f.resultNotes ?? ""} onChange={(e) => setF({ ...f, resultNotes: e.target.value })} placeholder="Ex.: muitas perguntas no direct" /></Field>
            <p className="mt-1 text-[11px] text-ink-muted">Esses números alimentam os relatórios e mostram qual conteúdo vende mais.</p>
          </div>
        )}
        {isEdit && value.origin !== "manual" && <p className="text-xs text-ink-muted">Sugerido pelo {value.origin === "ia" ? "Claude (IA)" : "motor de regras"}.</p>}
        <div className="flex flex-wrap justify-between gap-2 pt-2">
          {isEdit ? <Button type="button" variant="danger" icon={<Trash2 className="h-4 w-4" />} onClick={async () => { try { await remove(value.id); onClose(); } catch (err) { toast((err as Error).message, "error"); } }}>Excluir</Button> : <span />}
          <div className="flex gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button><Button type="submit">Salvar</Button></div>
        </div>
      </form>
    </Modal>
  );
}

function AiPlanModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const today = todayISO();
  const [period, setPeriod] = useState<"semana" | "mes">("semana");
  const [start, setStart] = useState(today);
  const ai = useAi<CalendarPlan>();
  const { create } = useCollection("calendar");
  const toast = useToast();
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [saving, setSaving] = useState(false);

  const run = async () => {
    const r = await ai.run({ action: "calendar", startDate: start, days: period === "semana" ? 7 : 30 });
    if (r) setSelected(new Set(r.data.items.map((_, i) => i)));
  };
  const save = async () => {
    if (!ai.result) return;
    setSaving(true);
    try {
      const rows = ai.result.data.items
        .filter((_, i) => selected.has(i))
        .map((i) => ({ date: i.date, time: /^\d{2}:\d{2}$/.test(i.time) ? i.time : "", kind: i.kind, title: i.title.slice(0, 160), description: i.description, status: "planejado" as const, origin: ai.result!.engine === "claude" ? ("ia" as const) : ("regras" as const) }));
      await create(rows);
      toast(`${rows.length} conteúdos adicionados ao calendário`);
      ai.setResult(null);
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Montar calendário com IA" wide>
      {!ai.result ? (
        <div className="space-y-3">
          <Notice>A IA usa a lógica semanal da loja (segunda desejo, terça Reels de novidades, quarta prova social, quinta campanha, sexta oferta do fim de semana, sábado Stories para a loja, domingo relacionamento), seus produtos e as datas comemorativas.</Notice>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Período"><Select value={period} onChange={(e) => setPeriod(e.target.value as "semana" | "mes")}><option value="semana">7 dias</option><option value="mes">30 dias</option></Select></Field>
            <Field label="A partir de"><Input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          </div>
          {ai.error && <ErrorBox message={ai.error} />}
          <div className="flex justify-end"><Button variant="gold" loading={ai.loading} icon={<Wand2 className="h-4 w-4" />} onClick={run}>Gerar calendário</Button></div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-ink-muted">{selected.size} de {ai.result.data.items.length} selecionados</p>
            <EngineBadge engine={ai.result.engine} />
          </div>
          {ai.result.warning && <Notice tone="warn">{ai.result.warning}</Notice>}
          <ul className="max-h-[50vh] divide-y divide-blush-100 overflow-y-auto">
            {ai.result.data.items.map((i, idx) => (
              <li key={idx} className="flex items-start gap-3 py-2">
                <input type="checkbox" className="mt-1 accent-rose-gold" checked={selected.has(idx)} onChange={(e) => { const s = new Set(selected); if (e.target.checked) s.add(idx); else s.delete(idx); setSelected(s); }} />
                <div className="min-w-0">
                  <p className="text-xs text-ink-muted">{WEEKDAYS[parseISO(i.date).getUTCDay()]} {formatDateBR(i.date)} · {i.time} · <span className={clsx("rounded px-1", KIND_INFO[i.kind].chip)}>{KIND_INFO[i.kind].label}</span></p>
                  <p className="text-sm font-medium">{i.title}</p>
                  <p className="text-xs text-ink-muted">{i.description}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => ai.setResult(null)}>Voltar</Button>
            <Button loading={saving} disabled={!selected.size} onClick={save}>Adicionar ao calendário</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
