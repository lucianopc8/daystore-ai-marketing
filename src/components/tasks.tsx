"use client";
import { useMemo, useState } from "react";
import clsx from "clsx";
import { Plus, Trash2, CheckCircle2, Circle } from "lucide-react";
import { useCollection } from "@/lib/client/api";
import { formatDateBR, todayISO } from "@/lib/metrics";
import type { Task } from "@/lib/schemas";
import { Badge, Button, EmptyState, Field, Input, Modal, Select, Spinner, useToast } from "./ui";

export const TASK_TYPES: Record<Task["type"], string> = {
  fotografar: "Fotografar produto",
  "gravar-reels": "Gravar Reels",
  "publicar-stories": "Publicar Stories",
  "criar-campanha": "Criar campanha",
  "responder-clientes": "Responder clientes",
  "divulgar-promocao": "Divulgar promoção",
  "atualizar-catalogo": "Atualizar catálogo",
  "criar-anuncio": "Criar anúncio",
  "analisar-resultados": "Analisar resultados",
  outro: "Outro",
};
const PRIO = { alta: 0, media: 1, baixa: 2 } as const;
// Tarefas mais próximas da venda vêm primeiro quando a prioridade empata
const SALES_WEIGHT: Record<Task["type"], number> = {
  "responder-clientes": 0, "divulgar-promocao": 1, "criar-anuncio": 2, "publicar-stories": 3, "gravar-reels": 4,
  "criar-campanha": 5, fotografar: 6, "atualizar-catalogo": 7, "analisar-resultados": 8, outro: 9,
};

export function TaskList({ onlyToday = false }: { onlyToday?: boolean }) {
  const { items, loading, error, create, update, remove } = useCollection("tasks");
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const today = todayISO();

  const list = useMemo(
    () =>
      items
        .filter((t) => (onlyToday ? t.date <= today && (t.status !== "feita" || t.date === today) : true))
        .sort(
          (a, b) =>
            Number(a.status === "feita") - Number(b.status === "feita") ||
            PRIO[a.priority] - PRIO[b.priority] ||
            SALES_WEIGHT[a.type] - SALES_WEIGHT[b.type] ||
            a.date.localeCompare(b.date),
        ),
    [items, onlyToday, today],
  );

  if (loading) return <Spinner />;
  return (
    <div>
      {error && <p className="mb-2 text-sm text-red-700">{error}</p>}
      {list.length === 0 ? (
        <EmptyState title="Nenhuma tarefa por aqui" text="Adicione tarefas ou use as sugeridas pela IA no topo do dashboard." />
      ) : (
        <ul className="divide-y divide-blush-100">
          {list.map((t) => (
            <li key={t.id} className="flex items-start gap-3 py-2.5">
              <button
                aria-label={t.status === "feita" ? "Marcar como pendente" : "Marcar como feita"}
                onClick={() => update(t.id, { status: t.status === "feita" ? "pendente" : "feita" }).catch((e) => toast(e.message, "error"))}
                className="mt-0.5 text-rose-gold"
              >
                {t.status === "feita" ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
              </button>
              <div className="min-w-0 flex-1">
                <p className={clsx("text-sm", t.status === "feita" ? "text-ink-muted line-through" : "text-ink")}>{t.title}</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <Badge tone={t.priority === "alta" ? "rose" : t.priority === "media" ? "gold" : "neutral"}>{t.priority}</Badge>
                  <Badge>{TASK_TYPES[t.type]}</Badge>
                  <Badge tone={t.date < today && t.status !== "feita" ? "red" : "neutral"}>{t.date === today ? "hoje" : formatDateBR(t.date)}</Badge>
                  {t.assignee && <Badge tone="blue">{t.assignee}</Badge>}
                </div>
              </div>
              <button aria-label="Excluir tarefa" onClick={() => remove(t.id).catch((e) => toast(e.message, "error"))} className="text-ink-muted hover:text-red-600">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Button size="sm" variant="secondary" className="mt-3" icon={<Plus className="h-4 w-4" />} onClick={() => setOpen(true)}>
        Nova tarefa
      </Button>
      <TaskModal
        open={open}
        onClose={() => setOpen(false)}
        onSave={async (data) => {
          await create(data);
          toast("Tarefa criada");
        }}
      />
    </div>
  );
}

function TaskModal({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (t: Partial<Task>) => Promise<void> }) {
  const [form, setForm] = useState<Partial<Task>>({ title: "", type: "outro", priority: "media", date: todayISO(), assignee: "" });
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  return (
    <Modal open={open} onClose={onClose} title="Nova tarefa de marketing">
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          try {
            await onSave({ ...form, status: "pendente" });
            setForm({ ...form, title: "" });
            onClose();
          } catch (err) {
            toast((err as Error).message, "error");
          } finally {
            setSaving(false);
          }
        }}
      >
        <Field label="Tarefa">
          <Input required minLength={2} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Ex.: Gravar Reels do colar ponto de luz" />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tipo">
            <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as Task["type"] })}>
              {Object.entries(TASK_TYPES).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </Select>
          </Field>
          <Field label="Prioridade">
            <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Task["priority"] })}>
              <option value="alta">Alta</option>
              <option value="media">Média</option>
              <option value="baixa">Baixa</option>
            </Select>
          </Field>
          <Field label="Data">
            <Input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <Field label="Responsável">
            <Input value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })} placeholder="Opcional" />
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={saving}>Criar tarefa</Button>
        </div>
      </form>
    </Modal>
  );
}
