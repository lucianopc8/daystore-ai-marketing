"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ImagePlus, Wand2, Megaphone, X, Camera, Clapperboard, MessageCircle, Palette, Video, Target, Hash, History, Trash2 } from "lucide-react";
import { useAi, useCollection } from "@/lib/client/api";
import { addDays, brl, todayISO } from "@/lib/metrics";
import { CAMPAIGN_TYPES, channelToKind, resolvePlanDate } from "@/lib/campaigns";
import type { CampaignResult, StudioPack } from "@/lib/ai/schemas";
import type { Campaign, CampaignType } from "@/lib/schemas";
import { OPT_OUT_LINE, hasOptOut } from "@/lib/whatsapp";
import { CampaignPlanView } from "@/components/campaign-plan";
import { SaveButton, ScheduleButton } from "@/components/schedule-button";
import { Badge, Button, Card, CopyButton, EmptyState, EngineBadge, ErrorBox, Field, Input, Modal, Notice, PageHeader, Select, Skeleton, Textarea, useToast } from "@/components/ui";

/** Reduz a foto no navegador (máx. 1280 px, JPEG) antes de enviar para a IA. */
async function shrinkImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error("Não foi possível ler esta imagem. Use JPG, PNG ou WEBP."));
      i.src = url;
    });
    const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Seu navegador não conseguiu processar a imagem.");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function StudioPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Studio />
    </Suspense>
  );
}

function Studio() {
  const params = useSearchParams();
  const products = useCollection("products");
  const ai = useAi<StudioPack>();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [productId, setProductId] = useState<string>("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [audience, setAudience] = useState("");
  const [objective, setObjective] = useState("Vender mais este produto");
  const [image, setImage] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [campaignOpen, setCampaignOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const saved = useCollection("saved_contents");
  const packs = saved.items.filter((s) => s.module === "estudio").sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const pick = (id: string) => {
    setProductId(id);
    const p = products.items.find((x) => x.id === id);
    if (!p) return;
    setName(p.name);
    setPrice(String(p.price).replace(".", ","));
    setDescription(p.description);
    if (!image) setPreview(p.photoUrl || null);
  };

  // abrir já com o produto vindo da tela de Produtos (/estudio?produto=id)
  const wanted = params.get("produto");
  useEffect(() => {
    if (wanted && !productId && products.items.some((p) => p.id === wanted)) pick(wanted);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, products.items]);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(f.type) && !/\.(jpe?g|png|webp)$/i.test(f.name)) return toast("Envie uma foto JPG, PNG ou WEBP.", "error");
    if (f.size > 15_000_000) return toast("Foto muito grande (máx. 15 MB).", "error");
    try {
      const data = await shrinkImage(f);
      setImage(data);
      setPreview(data);
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  const priceNum = Number(price.replace(/\./g, "").replace(",", ".")) || undefined;
  const generate = () => {
    if (name.trim().length < 2) return toast("Informe o nome do produto.", "error");
    ai.run({ action: "studio", productName: name.trim().slice(0, 120), price: priceNum, description: description || undefined, audience: audience || undefined, objective: objective || undefined, image: image ?? undefined });
  };
  const r = ai.result?.data;
  const engine = ai.result?.engine ?? "regras";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Estúdio Criativo"
        subtitle="Envie a foto de um produto e receba campanha, legenda, Stories, Reels, anúncio, WhatsApp, composição visual e prompt de imagem prontos."
        actions={<Button variant="secondary" icon={<History className="h-4 w-4" />} onClick={() => setHistoryOpen(true)}>Pacotes salvos ({packs.length})</Button>}
      />
      <Modal open={historyOpen} onClose={() => setHistoryOpen(false)} title="Pacotes criativos salvos">
        {packs.length === 0 ? <p className="text-sm text-ink-muted">Nenhum pacote salvo ainda. Gere um pacote e clique em Salvar.</p> : (
          <ul className="divide-y divide-blush-100">
            {packs.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span>{p.title} <span className="text-xs text-ink-muted">· {new Date(p.createdAt).toLocaleDateString("pt-BR")}</span></span>
                <span className="flex gap-1">
                  <Button size="sm" variant="secondary" onClick={() => { ai.setResult({ data: p.payload as StudioPack, engine: p.engine, generatedAt: p.createdAt }); setName((p.payload as StudioPack).title.replace(/^Pacote criativo: /, "")); setHistoryOpen(false); }}>Abrir</Button>
                  <Button size="sm" variant="ghost" aria-label="Excluir" onClick={() => saved.remove(p.id).catch((e) => toast(e.message, "error"))}><Trash2 className="h-3.5 w-3.5" /></Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Modal>

      <div className="grid gap-6 lg:grid-cols-[380px,1fr]">
        <Card title="Produto">
          <div className="space-y-3">
            <div
              role="button"
              tabIndex={0}
              aria-label="Enviar foto do produto"
              onClick={() => fileRef.current?.click()}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); onFile(e.dataTransfer.files[0]); }}
              className="relative flex aspect-[4/5] w-full cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-blush-200 bg-blush-50 text-center transition hover:border-rose-gold"
            >
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="Foto do produto" className="h-full w-full object-cover" />
              ) : (
                <div className="px-6 text-sm text-ink-muted">
                  <ImagePlus className="mx-auto mb-2 h-8 w-8 text-rose-gold" />
                  Toque para enviar a foto do produto
                  <p className="mt-1 text-xs">ou arraste a imagem aqui (JPG, PNG ou WEBP)</p>
                </div>
              )}
              {preview && (
                <button type="button" aria-label="Remover foto" onClick={(e) => { e.stopPropagation(); setImage(null); setPreview(null); if (fileRef.current) fileRef.current.value = ""; }} className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5 text-ink shadow">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" data-testid="studio-file" onChange={(e) => onFile(e.target.files?.[0])} />
            {preview && !image && <p className="text-xs text-ink-muted">Foto do catálogo (apenas visualização). Para a IA analisar a imagem, envie o arquivo da foto.</p>}

            <Field label="Usar produto do catálogo (opcional)">
              <Select value={productId} onChange={(e) => (e.target.value ? pick(e.target.value) : setProductId(""))}>
                <option value="">Produto novo / não cadastrado</option>
                {products.items.map((p) => <option key={p.id} value={p.id}>{p.name} · {brl(p.price)}</option>)}
              </Select>
            </Field>
            <Field label="Nome do produto"><Input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Brinco argola dourada" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Preço (R$)"><Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.,]/g, ""))} placeholder="59,90" /></Field>
              <Field label="Objetivo"><Input value={objective} maxLength={200} onChange={(e) => setObjective(e.target.value)} /></Field>
            </div>
            <Field label="Descrição"><Textarea value={description} maxLength={800} onChange={(e) => setDescription(e.target.value)} placeholder="Material, cor, tamanho, para que ocasião..." /></Field>
            <Field label="Público (opcional)"><Input value={audience} maxLength={200} onChange={(e) => setAudience(e.target.value)} placeholder="Padrão: o público das Configurações" /></Field>
            <Button className="w-full" variant="gold" size="lg" loading={ai.loading} icon={<Wand2 className="h-4 w-4" />} onClick={generate}>Gerar pacote criativo</Button>
            <Button className="w-full" variant="secondary" icon={<Megaphone className="h-4 w-4" />} disabled={name.trim().length < 2} onClick={() => setCampaignOpen(true)}>
              Criar campanha completa para este produto
            </Button>
            <p className="text-[11px] leading-relaxed text-ink-muted">A foto é usada só para esta geração e não fica salva. O armazenamento de fotos chega com a integração do banco de imagens.</p>
          </div>
        </Card>

        <div className="min-w-0 space-y-4">
          {ai.error && <ErrorBox message={ai.error} onRetry={generate} />}
          {ai.loading && <Skeleton className="h-96" />}
          {!ai.loading && !r && !ai.error && <EmptyState icon={<Palette className="h-8 w-8" />} title="O pacote criativo aparece aqui" text="Envie a foto, preencha o nome e clique em Gerar pacote criativo." />}
          {!ai.loading && r && ai.result && (
            <>
              <Card title={r.title} action={<div className="flex flex-wrap gap-2"><EngineBadge engine={engine} /><SaveButton data={{ module: "estudio", kind: "pacote", title: r.title, payload: r, engine }} /></div>}>
                {ai.result.warning && <div className="mb-3"><Notice tone="warn">{ai.result.warning}</Notice></div>}
                {image && engine === "regras" && <div className="mb-3"><Notice>A foto não foi analisada: a análise de imagem precisa da IA (Claude) conectada. Os textos usam o nome e a descrição.</Notice></div>}
                {r.photoNotes && <Block icon={<Camera className="h-4 w-4" />} title="Sobre a sua foto" text={r.photoNotes} />}
                <Block icon={<Target className="h-4 w-4" />} title="Ideia de campanha" text={r.campaignIdea} />
                <Block title="Texto promocional (arte / vitrine)" text={r.promoText} />
              </Card>
              <div className="grid gap-4 xl:grid-cols-2">
                <Card title="Legenda para o feed" action={<ScheduleButton kind="post" title={`Post: ${name}`} description={`${r.caption}\n\n${r.hashtags.join(" ")}`} productId={productId || undefined} engine={engine} />}>
                  <p className="prose-pre text-sm text-ink-soft">{r.caption}</p>
                  <p className="mt-2 flex items-start gap-1 text-xs text-rose-deep"><Hash className="mt-0.5 h-3 w-3 shrink-0" />{r.hashtags.join(" ")}</p>
                  <div className="mt-2"><CopyButton text={`${r.caption}\n\n${r.hashtags.join(" ")}`} /></div>
                </Card>
                <Card title="Sequência de Stories" action={<ScheduleButton kind="story" title={`Stories: ${name}`} description={r.stories.map((s, i) => `${i + 1}. ${s}`).join("\n")} productId={productId || undefined} engine={engine} />}>
                  <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink-soft">{r.stories.map((s, i) => <li key={i}>{s}</li>)}</ol>
                  <div className="mt-2"><CopyButton text={r.stories.map((s, i) => `${i + 1}. ${s}`).join("\n")} /></div>
                </Card>
                <Card title={<span className="flex items-center gap-2"><Clapperboard className="h-4 w-4 text-rose-gold" /> Roteiro de Reels</span>} action={<ScheduleButton kind="reels" title={`Reels: ${name}`} description={reelsText(r)} productId={productId || undefined} engine={engine} />}>
                  <p className="text-sm"><strong>Gancho:</strong> {r.reels.hook}</p>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink-soft">{r.reels.scenes.map((s, i) => <li key={i}>{s}</li>)}</ol>
                  <p className="mt-2 text-xs text-ink-muted">Áudio: {r.reels.audio} · CTA: {r.reels.cta}</p>
                  <div className="mt-2"><CopyButton text={reelsText(r)} /></div>
                </Card>
                <Card title="Criativo para anúncio" subtitle="Para usar no Gerenciador de Anúncios da Meta" action={<ScheduleButton kind="anuncio" title={`Anúncio: ${name}`} description={adText(r)} productId={productId || undefined} engine={engine} />}>
                  <dl className="space-y-1.5 text-sm">
                    <div><dt className="inline font-medium">Formato: </dt><dd className="inline text-ink-soft">{r.ad.format}</dd></div>
                    <div><dt className="inline font-medium">Título: </dt><dd className="inline text-ink-soft">{r.ad.headline}</dd></div>
                    <div><dt className="inline font-medium">Texto: </dt><dd className="inline text-ink-soft">{r.ad.primaryText}</dd></div>
                    <div><dt className="inline font-medium">Botão: </dt><dd className="inline text-ink-soft">{r.ad.cta}</dd></div>
                    <div><dt className="inline font-medium">Público: </dt><dd className="inline text-ink-soft">{r.ad.audience}</dd></div>
                  </dl>
                  <div className="mt-2"><CopyButton text={adText(r)} /></div>
                </Card>
                <Card title={<span className="flex items-center gap-2"><MessageCircle className="h-4 w-4 text-green-600" /> Mensagem de WhatsApp</span>}>
                  <p className="prose-pre rounded-2xl bg-[#E7F7E9] p-3 text-sm">{withOptOut(r.whatsapp)}</p>
                  <div className="mt-2"><CopyButton text={withOptOut(r.whatsapp)} /></div>
                  <p className="mt-1 text-[11px] text-ink-muted">Envie só para quem autorizou. Use a Central de WhatsApp para montar a campanha.</p>
                </Card>
                <Card title={<span className="flex items-center gap-2"><Palette className="h-4 w-4 text-rose-gold" /> Composição visual</span>}>
                  <p className="text-sm text-ink-soft">{r.visualComposition}</p>
                </Card>
                <Card title="Prompt para gerar imagem" subtitle="Cole em um gerador de imagens por IA">
                  <p className="rounded-xl bg-ink/5 p-3 font-mono text-xs leading-relaxed text-ink-soft">{r.imagePrompt}</p>
                  <div className="mt-2"><CopyButton text={r.imagePrompt} /></div>
                </Card>
                <Card title={<span className="flex items-center gap-2"><Video className="h-4 w-4 text-rose-gold" /> Vídeo publicitário</span>}>
                  <p className="text-sm text-ink-soft">{r.videoSuggestion}</p>
                  <div className="mt-2"><CopyButton text={r.videoSuggestion} /></div>
                </Card>
              </div>
            </>
          )}
        </div>
      </div>
      {campaignOpen && (
        <ProductCampaignModal
          onClose={() => setCampaignOpen(false)}
          productId={productId || null}
          productName={name.trim()}
          productDetails={[priceNum ? `preço ${brl(priceNum)}` : "", description].filter(Boolean).join(". ")}
        />
      )}
    </div>
  );
}

const withOptOut = (m: string) => (hasOptOut(m) ? m : m + OPT_OUT_LINE);
const reelsText = (r: StudioPack) => `Gancho: ${r.reels.hook}\n${r.reels.scenes.map((s, i) => `${i + 1}. ${s}`).join("\n")}\nÁudio: ${r.reels.audio}\nCTA: ${r.reels.cta}`;
const adText = (r: StudioPack) => `Formato: ${r.ad.format}\nTítulo: ${r.ad.headline}\nTexto: ${r.ad.primaryText}\nBotão: ${r.ad.cta}\nPúblico: ${r.ad.audience}`;

function Block({ title, text, icon }: { title: string; text: string; icon?: React.ReactNode }) {
  return (
    <div className="mb-3 rounded-xl border border-blush-100 p-3">
      <div className="mb-1 flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-ink-muted">{icon}{title}</p>
        <CopyButton text={text} />
      </div>
      <p className="prose-pre text-sm text-ink-soft">{text}</p>
    </div>
  );
}

function ProductCampaignModal({ onClose, productId, productName, productDetails }: { onClose: () => void; productId: string | null; productName: string; productDetails: string }) {
  const today = todayISO();
  const ai = useAi<CampaignResult>();
  const campaigns = useCollection("campaigns");
  const calendar = useCollection("calendar");
  const toast = useToast();
  const router = useRouter();
  const [type, setType] = useState<CampaignType>("novidades");
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(addDays(today, 6));
  const [budget, setBudget] = useState("0");
  const [saving, setSaving] = useState(false);
  const endOk = end < start ? start : end;
  const budgetNum = Number(budget.replace(",", ".")) || 0;

  const generate = () => ai.run({ action: "campaign", type, productIds: productId ? [productId] : [], startDate: start, endDate: endOk, budget: budgetNum, productName, productDetails: productDetails.slice(0, 800) || undefined });

  const save = async () => {
    if (!ai.result) return;
    setSaving(true);
    try {
      const { name, plan } = ai.result.data;
      const origin = ai.result.engine === "claude" ? ("ia" as const) : ("regras" as const);
      const created = (await campaigns.create({ name, type, status: "rascunho", startDate: start, endDate: endOk, productIds: productId ? [productId] : [], budget: budgetNum, plan, planEngine: ai.result.engine, resultsSource: "manual", notes: productId ? "" : `Produto: ${productName}` })) as Campaign;
      if (plan.calendar.length) {
        await calendar.create(plan.calendar.map((c, i) => ({ date: resolvePlanDate(c.day, i, plan.calendar.length, start, endOk), time: "", kind: channelToKind(c.channel), title: `${name}: ${c.action}`.slice(0, 160), description: `Canal: ${c.channel}`, status: "planejado" as const, campaignId: created.id, productId, origin })));
      }
      toast("Campanha criada e ações enviadas ao calendário");
      router.push(`/campanhas/${created.id}`);
    } catch (e) {
      toast((e as Error).message, "error");
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={`Campanha completa: ${productName}`} wide>
      {!ai.result ? (
        <div className="space-y-3">
          <Field label="Tipo de campanha">
            <Select value={type} onChange={(e) => setType(e.target.value as CampaignType)}>
              {Object.entries(CAMPAIGN_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Início"><Input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
            <Field label="Fim"><Input type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} /></Field>
            <Field label="Verba para anúncios (R$)"><Input inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value.replace(/[^\d.,]/g, ""))} /></Field>
          </div>
          {!productId && <Notice>Este produto não está no catálogo. A campanha é criada mesmo assim; cadastre-o em Produtos para acompanhar estoque e vendas.</Notice>}
          {ai.error && <ErrorBox message={ai.error} />}
          <div className="flex justify-end"><Button variant="gold" loading={ai.loading} icon={<Wand2 className="h-4 w-4" />} onClick={generate}>Gerar campanha</Button></div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-serif text-xl">{ai.result.data.name}</h4>
            <div className="flex gap-2"><Badge tone="rose">{CAMPAIGN_TYPES[type]}</Badge><EngineBadge engine={ai.result.engine} /></div>
          </div>
          {ai.result.warning && <Notice tone="warn">{ai.result.warning}</Notice>}
          <CampaignPlanView plan={ai.result.data.plan} />
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => ai.setResult(null)}>Ajustar e gerar de novo</Button>
            <Button loading={saving} onClick={save}>Salvar campanha e enviar ao calendário</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
