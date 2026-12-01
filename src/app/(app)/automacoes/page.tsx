"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Play, Workflow, CheckCircle2 } from "lucide-react";
import { useCollection, useSettings } from "@/lib/client/api";
import { runAutomations } from "@/lib/client/automations";
import { AUTOMATIONS, isOn, lastRunOf, type AutomationId } from "@/lib/automations";
import { formatDateBR } from "@/lib/metrics";
import { Badge, Button, Card, EmptyState, Notice, PageHeader, Skeleton, useToast } from "@/components/ui";

const REF_LINK: Record<string, string> = { task: "/#tarefas", campaign: "/campanhas", calendar: "/calendario", report: "/relatorios" };

export default function AutomationsPage() {
  const { settings, save } = useSettings();
  const runs = useCollection("automation_runs");
  const toast = useToast();
  const [running, setRunning] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const history = useMemo(() => [...runs.items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 40), [runs.items]);

  const toggle = async (id: AutomationId) => {
    if (!settings) return;
    setSaving(id);
    try {
      await save({ ...settings, automations: { ...settings.automations, [id]: !isOn(id, settings.automations) } });
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setSaving(null);
    }
  };
  const runNow = async () => {
    setRunning(true);
    try {
      const r = await runAutomations();
      if (r.failed.length) toast(`${r.failed.length} automação(ões) falharam: ${r.failed[0].error}`, "error");
      else toast(r.ran ? `${r.ran} ação(ões) criadas` : "Nada novo para fazer agora");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Automação de Marketing"
        subtitle="Rotinas que trabalham sozinhas todos os dias. Cada uma pode ser ligada ou desligada."
        actions={<Button variant="gold" loading={running} icon={<Play className="h-4 w-4" />} onClick={runNow}>Executar agora</Button>}
      />
      <Notice>As automações rodam quando alguém abre o sistema (uma vez por dia) ou pelo botão “Executar agora”. Elas <strong>não publicam nem enviam nada sozinhas</strong>: criam tarefas, rascunhos de campanha, ideias no calendário e relatórios para você aprovar.</Notice>

      {!settings ? <Skeleton className="h-64" /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {AUTOMATIONS.map((a) => {
            const on = isOn(a.id, settings.automations);
            const last = lastRunOf(runs.items, a.id);
            return (
              <div key={a.id} className={clsx("flex gap-3 rounded-2xl border bg-white p-4 shadow-soft transition", on ? "border-rose-gold/40" : "border-blush-100 opacity-80")} data-testid="automation">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{a.name}</p>
                  <p className="mt-0.5 text-xs text-ink-muted"><strong>Quando:</strong> {a.when}</p>
                  <p className="text-xs text-ink-muted"><strong>Faz:</strong> {a.does}</p>
                  <p className="mt-1.5 text-[11px] text-ink-muted">{last ? `Última ação: ${formatDateBR(last.date)} · ${last.summary}` : "Ainda não agiu."}</p>
                </div>
                <button
                  role="switch"
                  aria-checked={on}
                  aria-label={`${on ? "Desligar" : "Ligar"} ${a.name}`}
                  disabled={saving === a.id}
                  onClick={() => toggle(a.id)}
                  className={clsx("relative mt-1 h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50", on ? "bg-rose-gold" : "bg-ink/20")}
                >
                  <span className={clsx("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition", on ? "left-[22px]" : "left-0.5")} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      <Card title="Histórico" subtitle="O que as automações fizeram">
        {runs.loading ? <Skeleton className="h-32" /> : history.length === 0 ? (
          <EmptyState icon={<Workflow className="h-8 w-8" />} title="Nenhuma ação ainda" text="Clique em Executar agora para rodar as automações ligadas." />
        ) : (
          <ul className="divide-y divide-blush-100">
            {history.map((r) => {
              const def = AUTOMATIONS.find((a) => a.id === r.automationId);
              return (
                <li key={r.id} className="flex flex-col gap-1 py-2 text-sm sm:flex-row sm:items-center sm:justify-between">
                  <span className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /><span><Badge className="mr-1.5">{def?.name ?? r.automationId}</Badge>{r.summary}</span></span>
                  <span className="flex shrink-0 items-center gap-3 pl-6 text-xs text-ink-muted sm:pl-0">
                    {formatDateBR(r.date)}
                    {REF_LINK[r.refType] && <Link href={r.refType === "campaign" && r.refId ? `/campanhas/${r.refId}` : REF_LINK[r.refType]} className="text-rose-deep hover:underline">Ver</Link>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
