"use client";
import { useMemo, useState } from "react";
import { TrendingUp, Star } from "lucide-react";
import { useCollection } from "@/lib/client/api";
import { addDays, todayISO } from "@/lib/metrics";
import { recommendStrategies, STRATEGIES } from "@/lib/strategies";
import { Badge, Button, Card, Modal, Skeleton, useToast } from "@/components/ui";

export function GrowthStrategies() {
  const today = todayISO();
  const metrics = useCollection("metrics");
  const contacts = useCollection("contacts");
  const products = useCollection("products");
  const calendar = useCollection("calendar");
  const tasks = useCollection("tasks");
  const toast = useToast();
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const loading = metrics.loading || contacts.loading || products.loading || calendar.loading;
  const real = <T extends { source?: string }>(x: T) => x.source !== "simulado";
  const recs = useMemo(
    () => recommendStrategies({
      metrics: metrics.items.filter(real).filter((m) => m.date >= addDays(today, -29)),
      contacts: contacts.items.filter(real), products: products.items.filter(real), calendar: calendar.items, today,
    }),
    [metrics.items, contacts.items, products.items, calendar.items, today],
  );
  const recOf = (id: string) => recs.find((r) => r.id === id);
  const sorted = [...STRATEGIES].sort((a, b) => Number(!!recOf(b.id)) - Number(!!recOf(a.id)));
  const s = STRATEGIES.find((x) => x.id === open);

  const toTasks = async () => {
    if (!s) return;
    setBusy(true);
    try {
      for (const [i, step] of s.how.entries()) {
        await tasks.create({ title: step.slice(0, 160), date: today, priority: i === 0 ? "alta" : "media", status: "pendente" });
      }
      toast(`${s.how.length} tarefas criadas no Dashboard`);
      setOpen(null);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally { setBusy(false); }
  };

  return (
    <Card title={<span className="flex items-center gap-2"><TrendingUp className="h-4 w-4 text-rose-gold" /> Estratégias de crescimento</span>} subtitle="As marcadas com ★ são indicadas pelos seus dados reais e manuais">
      {loading ? <Skeleton className="h-40" /> : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {sorted.map((x) => {
            const r = recOf(x.id);
            return (
              <button key={x.id} onClick={() => setOpen(x.id)} className={`rounded-xl border p-3 text-left transition hover:shadow-soft ${r ? "border-rose-gold/50 bg-blush-50/60" : "border-blush-100"}`}>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-ink">{r && <Star className="mr-1 inline h-3.5 w-3.5 fill-rose-gold text-rose-gold" />}{x.name}</p>
                </div>
                <p className="mt-1 text-xs text-ink-soft">{r ? r.reason : x.objective}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  <Badge tone="neutral">Custo: {x.cost}</Badge>
                  <Badge tone="neutral">{x.difficulty}</Badge>
                  <Badge tone="neutral">{x.timeframe}</Badge>
                </div>
              </button>
            );
          })}
        </div>
      )}
      <Modal open={!!s} onClose={() => setOpen(null)} title={s?.name ?? ""}>
        {s && (
          <div className="space-y-3 text-sm">
            {recOf(s.id) && <p className="rounded-xl bg-blush-50 p-2 text-xs text-rose-deep">★ Indicada agora: {recOf(s.id)!.reason}</p>}
            <Row label="Objetivo">{s.objective}</Row>
            <Row label="Como executar"><ol className="list-decimal space-y-1 pl-5">{s.how.map((h) => <li key={h}>{h}</li>)}</ol></Row>
            <div className="grid grid-cols-2 gap-3">
              <Row label="Custo">{s.cost}</Row>
              <Row label="Dificuldade">{s.difficulty}</Row>
              <Row label="Prazo">{s.timeframe}</Row>
              <Row label="Indicador de sucesso">{s.kpi}</Row>
            </div>
            <Row label="Resultado esperado">{s.expected} <span className="text-[11px] text-ink-muted">(expectativa, não garantia)</span></Row>
            <div className="flex justify-end"><Button loading={busy} onClick={toTasks}>Transformar em tarefas</Button></div>
          </div>
        )}
      </Modal>
    </Card>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">{label}</p>
      <div className="mt-0.5 text-ink-soft">{children}</div>
    </div>
  );
}
