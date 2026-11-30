"use client";
import { useEffect, useState } from "react";
import { useCollection } from "@/lib/client/api";
import { todayISO } from "@/lib/metrics";
import type { Metric } from "@/lib/schemas";
import { Button, Field, Input, Modal, Notice, Textarea, useToast } from "./ui";

const GROUPS: { title: string; fields: { key: keyof Metric; label: string; money?: boolean; hint?: string }[] }[] = [
  {
    title: "Vendas",
    fields: [
      { key: "revenue", label: "Vendas pelo marketing (R$)", money: true, hint: "Vendas que vieram de Instagram, WhatsApp, anúncios ou indicação" },
      { key: "orders", label: "Pedidos" },
      { key: "newCustomers", label: "Clientes novos" },
      { key: "leads", label: "Leads (pessoas interessadas)" },
    ],
  },
  {
    title: "Instagram",
    fields: [
      { key: "igViews", label: "Visualizações" },
      { key: "reach", label: "Contas alcançadas" },
      { key: "igFollowers", label: "Total de seguidores hoje" },
      { key: "engagement", label: "Interações", hint: "Curtidas + comentários + salvamentos + compartilhamentos" },
    ],
  },
  {
    title: "WhatsApp e anúncios",
    fields: [
      { key: "whatsappClicks", label: "Cliques / conversas no WhatsApp" },
      { key: "adSpend", label: "Investimento em anúncios (R$)", money: true },
    ],
  },
  {
    title: "De onde vieram as clientes que compraram",
    fields: [
      { key: "originInstagram", label: "Instagram" },
      { key: "originWhatsapp", label: "WhatsApp" },
      { key: "originLoja", label: "Loja física" },
      { key: "originIndicacao", label: "Indicação" },
      { key: "originAnuncio", label: "Anúncios" },
    ],
  },
];

export function MetricForm({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { items, create, update } = useCollection("metrics");
  const toast = useToast();
  const [date, setDate] = useState(todayISO());
  const [values, setValues] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const existing = items.find((m) => m.date === date && m.source === "manual");

  const loadExisting = (d: string) => {
    setDate(d);
    const e = items.find((m) => m.date === d && m.source === "manual");
    if (e) {
      const v: Record<string, string> = {};
      GROUPS.flatMap((g) => g.fields).forEach((f) => (v[f.key] = String(e[f.key] ?? "")));
      setValues(v);
      setNotes(e.notes);
    } else {
      setValues({});
      setNotes("");
    }
  };

  useEffect(() => {
    if (open) loadExisting(date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, items.length]);

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setSaving(true);
    const payload: Record<string, unknown> = { date, source: "manual", notes };
    for (const f of GROUPS.flatMap((g) => g.fields)) {
      const raw = (values[f.key] ?? "").replace(/\./g, "").replace(",", ".");
      payload[f.key] = raw === "" ? 0 : Number(raw);
    }
    try {
      if (existing) await update(existing.id, payload as Partial<Metric>);
      else await create(payload as Partial<Metric>);
      toast("Resultados salvos");
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Registrar resultados do dia" wide>
      <form onSubmit={submit} className="space-y-5">
        <Notice>
          Estes dados ficam marcados como <strong>manuais</strong>. Quando a integração com Instagram/Meta for conectada, os números chegarão automaticamente como <strong>dados reais</strong>.
        </Notice>
        <Field label="Data" className="max-w-xs">
          <Input type="date" value={date} max={todayISO()} onChange={(e) => loadExisting(e.target.value)} required />
        </Field>
        {existing && <p className="text-xs text-rose-deep">Já existe um registro manual nesta data. Salvar vai atualizá-lo.</p>}
        {GROUPS.map((g) => (
          <fieldset key={g.title}>
            <legend className="mb-2 text-sm font-medium text-ink">{g.title}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {g.fields.map((f) => (
                <Field key={f.key} label={f.label} hint={f.hint}>
                  <Input
                    inputMode="decimal"
                    value={values[f.key] ?? ""}
                    placeholder="0"
                    onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value.replace(/[^\d.,]/g, "") }))}
                  />
                </Field>
              ))}
            </div>
          </fieldset>
        ))}
        <Field label="Observações">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ex.: choveu, loja vazia; Reels do brinco viralizou" />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={saving}>
            Salvar resultados
          </Button>
        </div>
      </form>
    </Modal>
  );
}
