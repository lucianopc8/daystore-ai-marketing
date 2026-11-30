"use client";
import { useState } from "react";
import { CalendarPlus, BookmarkPlus } from "lucide-react";
import { useCollection } from "@/lib/client/api";
import { todayISO } from "@/lib/metrics";
import type { CalendarKind, SavedContentInput } from "@/lib/schemas";
import { Button, Field, Input, Modal, useToast } from "./ui";

export function ScheduleButton({ kind, title, description, productId, engine }: { kind: CalendarKind; title: string; description: string; productId?: string; engine: "claude" | "regras" }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(todayISO());
  const [time, setTime] = useState("12:00");
  const [saving, setSaving] = useState(false);
  const { create } = useCollection("calendar");
  const toast = useToast();
  return (
    <>
      <Button size="sm" variant="secondary" icon={<CalendarPlus className="h-3.5 w-3.5" />} onClick={() => setOpen(true)}>
        Agendar no calendário
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Agendar no calendário">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Data"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="Horário"><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
        </div>
        <p className="mt-3 text-xs text-ink-muted">O conteúdo entra no calendário com status &quot;Planejado&quot;.</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button
            loading={saving}
            onClick={async () => {
              setSaving(true);
              try {
                await create({ date, time, kind, title: title.slice(0, 160), description: description.slice(0, 4000), status: "planejado", productId: productId ?? null, origin: engine === "claude" ? "ia" : "regras" });
                toast("Agendado no calendário");
                setOpen(false);
              } catch (e) {
                toast((e as Error).message, "error");
              } finally {
                setSaving(false);
              }
            }}
          >
            Agendar
          </Button>
        </div>
      </Modal>
    </>
  );
}

export function SaveButton({ data }: { data: SavedContentInput }) {
  const { create } = useCollection("saved_contents");
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  return (
    <Button
      size="sm"
      variant="secondary"
      loading={saving}
      icon={<BookmarkPlus className="h-3.5 w-3.5" />}
      onClick={async () => {
        setSaving(true);
        try {
          await create({ ...data, title: data.title.slice(0, 160) });
          toast("Salvo na biblioteca");
        } catch (e) {
          toast((e as Error).message, "error");
        } finally {
          setSaving(false);
        }
      }}
    >
      Salvar
    </Button>
  );
}
