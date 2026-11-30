"use client";
import { useEffect } from "react";
import Link from "next/link";
import { Sparkles, RefreshCw, Camera, Package, Film, AlertTriangle, MessageCircle, Target, ListChecks } from "lucide-react";
import { useAi, useCollection } from "@/lib/client/api";
import { todayISO } from "@/lib/metrics";
import type { AiResponse, DailyBrief as Brief } from "@/lib/ai/schemas";
import { Button, CopyButton, EngineBadge, ErrorBox, Notice, Skeleton, useToast } from "./ui";

const KEY = "daystore.brief";

function readCache(): AiResponse<Brief> | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { day: string; res: AiResponse<Brief> };
    return v.day === todayISO() ? v.res : null;
  } catch {
    return null;
  }
}

export function DailyBrief() {
  const { result, loading, error, run, setResult } = useAi<Brief>();
  const { create: createTask } = useCollection("tasks");
  const toast = useToast();

  const load = async (force = false) => {
    if (!force) {
      const cached = readCache();
      if (cached) return setResult(cached);
    }
    const r = await run({ action: "daily-brief" });
    if (r) {
      try {
        localStorage.setItem(KEY, JSON.stringify({ day: todayISO(), res: r }));
      } catch {
        /* armazenamento indisponível: segue sem cache */
      }
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const b = result?.data;

  const addTasks = async () => {
    if (!b) return;
    try {
      await createTask(b.tasks.map((t) => ({ title: t.title, priority: t.priority, date: todayISO(), status: "pendente" as const, type: "outro" as const })));
      toast(`${b.tasks.length} tarefas adicionadas para hoje`);
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  return (
    <section className="relative overflow-hidden rounded-3xl bg-ink p-5 text-white shadow-soft sm:p-7">
      <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-rose-gold/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 left-10 h-60 w-60 rounded-full bg-champagne-400/20 blur-3xl" />
      <div className="relative">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-champagne-300">
            <Sparkles className="h-4 w-4" /> O que fazer hoje para vender mais
          </p>
          <div className="flex items-center gap-2">
            {result && <EngineBadge engine={result.engine} />}
            <Button size="sm" variant="secondary" className="!border-white/20 !bg-white/10 !text-white hover:!bg-white/20" icon={<RefreshCw className="h-3.5 w-3.5" />} loading={loading} onClick={() => load(true)}>
              Atualizar
            </Button>
          </div>
        </div>

        {loading && !b && (
          <div className="mt-5 space-y-3">
            <Skeleton className="h-7 w-3/4 !bg-white/10" />
            <Skeleton className="h-4 w-1/2 !bg-white/10" />
            <div className="grid gap-3 sm:grid-cols-3">
              <Skeleton className="h-28 !bg-white/10" />
              <Skeleton className="h-28 !bg-white/10" />
              <Skeleton className="h-28 !bg-white/10" />
            </div>
          </div>
        )}
        {error && <div className="mt-4"><ErrorBox message={error} onRetry={() => load(true)} /></div>}

        {b && (
          <>
            <h2 className="mt-4 max-w-4xl font-serif text-xl leading-snug sm:text-2xl">{b.headline}</h2>
            <p className="mt-3 inline-flex items-start gap-2 rounded-xl bg-rose-gold/25 px-3 py-2 text-sm text-blush-100">
              <Target className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <strong>Prioridade do dia:</strong> {b.priority}
              </span>
            </p>
            {result?.warning && <div className="mt-3"><Notice tone="warn">{result.warning}</Notice></div>}

            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <Tile icon={<Camera className="h-4 w-4" />} label={`O que postar · ${b.post.format}`} title={b.post.title} text={b.post.description} />
              <Tile icon={<Package className="h-4 w-4" />} label="Produto para divulgar" title={b.product.name} text={b.product.reason} />
              <Tile icon={<Film className="h-4 w-4" />} label="Story do dia" title={b.story.idea}>
                <ol className="mt-2 space-y-1 text-xs text-white/70">
                  {b.story.steps.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ol>
              </Tile>
              <Tile
                icon={<AlertTriangle className="h-4 w-4" />}
                label="Campanha que precisa de atenção"
                title={b.campaignAttention?.name ?? "Nenhuma no momento"}
                text={b.campaignAttention ? `${b.campaignAttention.issue}. ${b.campaignAttention.action}` : "Suas campanhas estão sem alertas."}
              />
              <Tile icon={<MessageCircle className="h-4 w-4" />} label={`WhatsApp · ${b.whatsapp.segment}`} title="Mensagem sugerida">
                <p className="mt-1 line-clamp-4 whitespace-pre-wrap text-xs text-white/70">{b.whatsapp.message}</p>
                <div className="mt-2 flex gap-2">
                  <CopyButton text={b.whatsapp.message} />
                  <Link href="/whatsapp" className="rounded-xl px-2 py-1.5 text-xs text-champagne-300 hover:underline">
                    Planejar envio →
                  </Link>
                </div>
              </Tile>
              <Tile icon={<Target className="h-4 w-4" />} label="Anúncio que vale testar" title={b.adTest.budget} text={b.adTest.idea} />
            </div>

            <div className="mt-5 rounded-2xl bg-white/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-2 text-sm font-medium">
                  <ListChecks className="h-4 w-4 text-champagne-300" /> Tarefas sugeridas (por potencial de venda)
                </p>
                <Button size="sm" variant="gold" onClick={addTasks}>
                  Adicionar às tarefas de hoje
                </Button>
              </div>
              <ul className="mt-3 grid gap-1.5 text-sm text-white/80 sm:grid-cols-2">
                {b.tasks.map((t, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className={t.priority === "alta" ? "text-rose-light" : t.priority === "media" ? "text-champagne-300" : "text-white/40"}>●</span>
                    {t.title}
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function Tile({ icon, label, title, text, children }: { icon: React.ReactNode; label: string; title: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
      <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-champagne-300">
        {icon} {label}
      </p>
      <p className="mt-1.5 font-medium leading-snug">{title}</p>
      {text && <p className="mt-1 text-xs leading-relaxed text-white/70">{text}</p>}
      {children}
    </div>
  );
}
