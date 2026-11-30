"use client";
import { useState } from "react";
import { Wand2, Image as ImageIcon, Film, Type, Layers, Hash, Clock, Music } from "lucide-react";
import { useAi, useCollection } from "@/lib/client/api";
import {
  FEED_TYPES, REELS_TYPES,
  type AiResponse, type CaptionSet, type FeedPost, type ReelsScript, type StorySequence,
} from "@/lib/ai/schemas";
import { ProductPicker, cleanRef, type ProductRef } from "@/components/product-picker";
import { ScheduleButton, SaveButton } from "@/components/schedule-button";
import { Badge, Button, Card, CopyButton, EmptyState, EngineBadge, ErrorBox, Field, Input, Notice, PageHeader, Select, Skeleton, Tabs } from "@/components/ui";

type Mode = "feed" | "stories" | "reels" | "legenda";

export default function InstagramPage() {
  const [mode, setMode] = useState<Mode>("feed");
  const [feedType, setFeedType] = useState<keyof typeof FEED_TYPES>("produto");
  const [reelsType, setReelsType] = useState<keyof typeof REELS_TYPES>("vendas");
  const [goal, setGoal] = useState("");
  const [ref, setRef] = useState<ProductRef>({});
  const ai = useAi<FeedPost | StorySequence | ReelsScript | CaptionSet>();
  const [lastMode, setLastMode] = useState<Mode>("feed");
  const saved = useCollection("saved_contents");
  const library = saved.items.filter((s) => s.module === "instagram").sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const generate = () => {
    const r = cleanRef(ref);
    setLastMode(mode);
    if (mode === "feed") ai.run({ action: "instagram-feed", type: feedType, ...r });
    if (mode === "stories") ai.run({ action: "instagram-stories", goal: goal || undefined, ...r });
    if (mode === "reels") ai.run({ action: "instagram-reels", type: reelsType, ...r });
    if (mode === "legenda") ai.run({ action: "instagram-caption", goal: goal || undefined, ...r });
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Central de Conteúdo para Instagram" subtitle="Posts de feed, sequências de Stories, roteiros de Reels e legendas prontas para copiar, salvar ou agendar." />
      <div className="grid gap-6 lg:grid-cols-[360px,1fr]">
        <Card title="Criar conteúdo">
          <Tabs<Mode>
            value={mode}
            onChange={setMode}
            options={[
              { value: "feed", label: "Feed" },
              { value: "stories", label: "Stories" },
              { value: "reels", label: "Reels" },
              { value: "legenda", label: "Legendas" },
            ]}
          />
          <div className="mt-4 space-y-3">
            {mode === "feed" && (
              <Field label="Tipo de post">
                <Select value={feedType} onChange={(e) => setFeedType(e.target.value as keyof typeof FEED_TYPES)}>
                  {Object.entries(FEED_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Select>
              </Field>
            )}
            {mode === "reels" && (
              <Field label="Tipo de Reels">
                <Select value={reelsType} onChange={(e) => setReelsType(e.target.value as keyof typeof REELS_TYPES)}>
                  {Object.entries(REELS_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Select>
              </Field>
            )}
            {(mode === "stories" || mode === "legenda") && (
              <Field label="Objetivo (opcional)">
                <Input value={goal} maxLength={200} onChange={(e) => setGoal(e.target.value)} placeholder="Ex.: levar para o WhatsApp, divulgar promoção..." />
              </Field>
            )}
            <ProductPicker value={ref} onChange={setRef} />
            <Button className="w-full" variant="gold" size="lg" loading={ai.loading} icon={<Wand2 className="h-4 w-4" />} onClick={generate}>
              Gerar com IA
            </Button>
          </div>
        </Card>

        <div className="min-w-0 space-y-4">
          {ai.error && <ErrorBox message={ai.error} onRetry={generate} />}
          {ai.loading && <Skeleton className="h-80" />}
          {!ai.loading && !ai.result && !ai.error && (
            <EmptyState icon={<Layers className="h-8 w-8" />} title="Seu conteúdo aparece aqui" text="Escolha o formato, o produto e clique em Gerar com IA." />
          )}
          {!ai.loading && ai.result && <Result mode={lastMode} res={ai.result} productId={ref.productId} />}
        </div>
      </div>

      <Card title="Biblioteca de conteúdos salvos" subtitle={`${library.length} conteúdo(s)`}>
        {library.length === 0 ? <p className="text-sm text-ink-muted">Conteúdos salvos aparecem aqui para reaproveitar depois.</p> : (
          <ul className="divide-y divide-blush-100">
            {library.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span className="min-w-0 truncate">{s.title}</span>
                <span className="flex items-center gap-2">
                  <EngineBadge engine={s.engine} />
                  <CopyButton text={contentToText(s.kind as Mode, s.payload)} />
                  <Button size="sm" variant="ghost" onClick={() => saved.remove(s.id)}>Excluir</Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function contentToText(mode: Mode, d: unknown): string {
  if (mode === "feed") {
    const x = d as FeedPost;
    return `${x.caption}\n\n${x.hashtags.join(" ")}`;
  }
  if (mode === "stories") {
    const x = d as StorySequence;
    return x.stories.map((s, i) => `STORY ${i + 1} (${s.goal})\nVisual: ${s.visual}\nTexto: ${s.text}\nInteração: ${s.interaction}`).join("\n\n");
  }
  if (mode === "reels") {
    const x = d as ReelsScript;
    return [`ROTEIRO: ${x.title}`, `Gancho: ${x.hook}`, ...x.scenes.map((s, i) => `Cena ${i + 1} (${s.seconds}s): ${s.scene}\n  Texto na tela: ${s.screenText}\n  Narração: ${s.narration}`), `Produto: ${x.product}`, `Áudio: ${x.audio}`, `CTA: ${x.cta}`, "", `LEGENDA:\n${x.caption}\n\n${x.hashtags.join(" ")}`].join("\n");
  }
  const x = d as CaptionSet;
  return x.options.map((o) => `[${o.style}]\n${o.caption}`).join("\n\n") + `\n\n${x.hashtags.join(" ")}`;
}

function Result({ mode, res, productId }: { mode: Mode; res: AiResponse<unknown>; productId?: string }) {
  const text = contentToText(mode, res.data);
  const title = (res.data as { title: string }).title;
  const kind = mode === "reels" ? "reels" : mode === "stories" ? "story" : "post";
  return (
    <Card
      title={title}
      action={<EngineBadge engine={res.engine} />}
    >
      {res.warning && <div className="mb-3"><Notice tone="warn">{res.warning}</Notice></div>}
      <div className="mb-4 flex flex-wrap gap-2">
        <CopyButton text={text} label="Copiar tudo" />
        <ScheduleButton kind={kind} title={title} description={text} productId={productId} engine={res.engine} />
        <SaveButton data={{ module: "instagram", kind: mode, title, payload: res.data, engine: res.engine }} />
      </div>
      {mode === "feed" && <FeedView d={res.data as FeedPost} />}
      {mode === "stories" && <StoriesView d={res.data as StorySequence} />}
      {mode === "reels" && <ReelsView d={res.data as ReelsScript} />}
      {mode === "legenda" && <CaptionView d={res.data as CaptionSet} />}
    </Card>
  );
}

function Row({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <div className="mt-0.5 text-rose-gold">{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">{label}</p>
        <div className="text-sm text-ink-soft">{children}</div>
      </div>
    </div>
  );
}

function Hashtags({ tags }: { tags: string[] }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {tags.map((h) => <Badge key={h} tone="rose">{h}</Badge>)}
      <CopyButton text={tags.join(" ")} label="Copiar hashtags" />
    </div>
  );
}

function FeedView({ d }: { d: FeedPost }) {
  return (
    <div className="space-y-4">
      <Row icon={<Type className="h-4 w-4" />} label="Gancho / título da arte"><p className="font-medium text-ink">{d.hook}</p></Row>
      <Row icon={<ImageIcon className="h-4 w-4" />} label="Sugestão visual">{d.visual}</Row>
      <Row icon={<Type className="h-4 w-4" />} label="Legenda">
        <div className="rounded-xl bg-blush-50 p-3"><p className="prose-pre">{d.caption}</p></div>
        <div className="mt-2"><CopyButton text={d.caption} label="Copiar legenda" /></div>
      </Row>
      <Row icon={<Hash className="h-4 w-4" />} label="Hashtags"><Hashtags tags={d.hashtags} /></Row>
      <Row icon={<Clock className="h-4 w-4" />} label="Melhor horário">{d.bestTime}</Row>
    </div>
  );
}

function StoriesView({ d }: { d: StorySequence }) {
  return (
    <div>
      <p className="mb-3 text-xs text-ink-muted"><Clock className="mr-1 inline h-3.5 w-3.5" />{d.bestTime}</p>
      <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-thin">
        {d.stories.map((s, i) => (
          <div key={i} className="flex w-52 shrink-0 flex-col rounded-2xl bg-gradient-to-b from-ink to-ink-soft p-4 text-white" style={{ aspectRatio: "9/16" }}>
            <Badge tone="gold" className="self-start">Story {i + 1}</Badge>
            <p className="mt-2 text-[11px] uppercase tracking-wider text-champagne-300">{s.goal}</p>
            <p className="mt-auto font-serif text-lg leading-snug">{s.text}</p>
            <p className="mt-3 text-[11px] text-white/60">🎬 {s.visual}</p>
            <p className="mt-1 text-[11px] text-white/60">✨ {s.interaction}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function ReelsView({ d }: { d: ReelsScript }) {
  const total = d.scenes.reduce((a, s) => a + s.seconds, 0);
  return (
    <div className="space-y-4">
      <Row icon={<Film className="h-4 w-4" />} label="Gancho inicial (3s)"><p className="font-medium text-ink">{d.hook}</p></Row>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="text-[11px] uppercase tracking-wider text-ink-muted">
            <tr><th className="py-2 pr-3">#</th><th className="pr-3">Cena</th><th className="pr-3">Texto na tela</th><th className="pr-3">Narração</th><th>Tempo</th></tr>
          </thead>
          <tbody className="divide-y divide-blush-100">
            {d.scenes.map((s, i) => (
              <tr key={i} className="align-top">
                <td className="py-2 pr-3 text-ink-muted">{i + 1}</td>
                <td className="py-2 pr-3">{s.scene}</td>
                <td className="py-2 pr-3 font-medium">{s.screenText}</td>
                <td className="py-2 pr-3 text-ink-soft">{s.narration}</td>
                <td className="py-2 text-ink-muted">{s.seconds}s</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-1 text-xs text-ink-muted">Duração total: {total}s</p>
      </div>
      <Row icon={<ImageIcon className="h-4 w-4" />} label="Produto">{d.product}</Row>
      <Row icon={<Music className="h-4 w-4" />} label="Música / estilo sonoro">{d.audio}</Row>
      <Row icon={<Type className="h-4 w-4" />} label="CTA final"><p className="font-medium text-ink">{d.cta}</p></Row>
      <Row icon={<Type className="h-4 w-4" />} label="Legenda"><div className="rounded-xl bg-blush-50 p-3"><p className="prose-pre">{d.caption}</p></div></Row>
      <Row icon={<Hash className="h-4 w-4" />} label="Hashtags"><Hashtags tags={d.hashtags} /></Row>
    </div>
  );
}

function CaptionView({ d }: { d: CaptionSet }) {
  return (
    <div className="space-y-3">
      {d.options.map((o, i) => (
        <div key={i} className="rounded-xl border border-blush-100 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <Badge tone="gold">{o.style}</Badge>
            <CopyButton text={`${o.caption}\n\n${d.hashtags.join(" ")}`} />
          </div>
          <p className="prose-pre text-sm text-ink-soft">{o.caption}</p>
        </div>
      ))}
      <Row icon={<Hash className="h-4 w-4" />} label="Hashtags"><Hashtags tags={d.hashtags} /></Row>
    </div>
  );
}
