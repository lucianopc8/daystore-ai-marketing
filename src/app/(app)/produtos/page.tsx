"use client";
import { useMemo, useState } from "react";
import { Plus, Pencil, Trash2, Package, Sparkles } from "lucide-react";
import { useCollection } from "@/lib/client/api";
import { brl, pct, todayISO } from "@/lib/metrics";
import { productInsights, productRecommendation, suggestKits, type ProductInsight } from "@/lib/ai/context";
import type { Product } from "@/lib/schemas";
import { Badge, Button, Card, EmptyState, Field, Input, Modal, Notice, PageHeader, Select, Skeleton, SourceBadge, Textarea, useToast } from "@/components/ui";

const TAG_LABEL: Record<ProductInsight["tags"][number], { label: string; tone: "rose" | "gold" | "green" | "red" | "blue" | "dark" }> = {
  parado: { label: "Parado", tone: "red" },
  "alta-margem": { label: "Alta margem", tone: "green" },
  novo: { label: "Novo", tone: "blue" },
  "mais-vendido": { label: "Mais vendido", tone: "dark" },
  "ultimas-unidades": { label: "Últimas unidades", tone: "gold" },
  "potencial-viral": { label: "Potencial viral", tone: "rose" },
};

export default function ProductsPage() {
  const { items, loading, remove } = useCollection("products");
  const [modal, setModal] = useState<Product | "new" | null>(null);
  const [q, setQ] = useState("");
  const toast = useToast();
  const insights = useMemo(() => productInsights(items, todayISO()), [items]);
  const paused = items.filter((p) => p.status === "pausado");
  const list = [...insights, ...paused.map((p) => ({ ...p, margin: null, daysInStock: 0, sellThrough: 0, tags: [], viralScore: 0 }) as ProductInsight)]
    .filter((p) => `${p.name} ${p.category}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  const kits = suggestKits(insights);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Produtos"
        subtitle="Catálogo para marketing. A IA usa preço, custo, estoque e vendas para escolher o que divulgar. (A inteligência de produtos completa chega na Fase 2.)"
        actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setModal("new")}>Novo produto</Button>}
      />
      {kits.length > 0 && (
        <Card title={<span className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-rose-gold" /> Kits sugeridos</span>} subtitle="Combinações para aumentar o ticket médio e girar estoque">
          <div className="grid gap-3 md:grid-cols-3">
            {kits.map((k, i) => (
              <div key={i} className="rounded-xl bg-blush-50 p-3 text-sm">
                <p className="font-medium">{k.products.map((p) => p.name).join(" + ")}</p>
                <p className="mt-1 text-xs text-ink-muted">De {brl(k.total)} por <strong className="text-rose-deep">{brl(k.suggestedPrice)}</strong> (cerca de 12% off)</p>
              </div>
            ))}
          </div>
        </Card>
      )}
      <Input placeholder="Buscar por nome ou categoria" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-sm" />
      {loading ? <Skeleton className="h-64" /> : list.length === 0 ? (
        <EmptyState icon={<Package className="h-8 w-8" />} title="Nenhum produto cadastrado" text="Cadastre os produtos principais com preço, custo e estoque para a IA recomendar o que divulgar." action={<Button onClick={() => setModal("new")}>Cadastrar produto</Button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((p) => (
            <div key={p.id} className="flex flex-col rounded-2xl border border-blush-100 bg-white p-4 shadow-soft">
              <div className="flex gap-3">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-blush-50">
                  {p.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.photoUrl} alt={p.name} className="h-full w-full object-cover" />
                  ) : <Package className="m-auto mt-5 h-6 w-6 text-rose-light" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium leading-snug">{p.name}</p>
                  <p className="text-xs text-ink-muted">{p.category} · {brl(p.price)} · estoque {p.stock} · vendidos {p.unitsSold}</p>
                  <p className="text-xs text-ink-muted">Margem: {p.margin === null ? "informe o custo" : pct(p.margin)}{p.status !== "ativo" && ` · ${p.status}`}</p>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {p.source !== "manual" && <SourceBadge source={p.source} />}
                {p.tags.map((t) => <Badge key={t} tone={TAG_LABEL[t].tone}>{TAG_LABEL[t].label}</Badge>)}
              </div>
              {p.status !== "pausado" && <p className="mt-2 text-xs leading-relaxed text-ink-soft">{productRecommendation(p)}</p>}
              <div className="mt-auto flex justify-end gap-1 pt-3">
                <Button size="sm" variant="ghost" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setModal(items.find((x) => x.id === p.id)!)}>Editar</Button>
                <Button size="sm" variant="ghost" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => remove(p.id).catch((e) => toast(e.message, "error"))}>Excluir</Button>
              </div>
            </div>
          ))}
        </div>
      )}
      {modal && <ProductModal initial={modal === "new" ? null : modal} onClose={() => setModal(null)} />}
    </div>
  );
}

function ProductModal({ initial, onClose }: { initial: Product | null; onClose: () => void }) {
  const { create, update } = useCollection("products");
  const toast = useToast();
  const [f, setF] = useState<Record<string, string>>(() => ({
    name: initial?.name ?? "",
    category: initial?.category ?? "",
    price: String(initial?.price ?? ""),
    cost: String(initial?.cost ?? ""),
    stock: String(initial?.stock ?? ""),
    unitsSold: String(initial?.unitsSold ?? "0"),
    entryDate: initial?.entryDate ?? todayISO(),
    status: initial?.status ?? "ativo",
    description: initial?.description ?? "",
    photoUrl: initial?.photoUrl ?? "",
  }));
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const n = (v: string) => Number(v.replace(",", ".")) || 0;
  const margin = n(f.price) > 0 && n(f.cost) > 0 ? (n(f.price) - n(f.cost)) / n(f.price) : null;
  return (
    <Modal open onClose={onClose} title={initial ? "Editar produto" : "Novo produto"}>
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        const data = { ...f, price: n(f.price), cost: n(f.cost), stock: Math.round(n(f.stock)), unitsSold: Math.round(n(f.unitsSold)), status: f.status as Product["status"] };
        try {
          if (initial) await update(initial.id, data); else await create({ ...data, source: "manual" });
          toast("Produto salvo");
          onClose();
        } catch (err) { toast((err as Error).message, "error"); }
      }}>
        <Field label="Nome"><Input required value={f.name} onChange={set("name")} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Categoria"><Input required list="cats" value={f.category} onChange={set("category")} placeholder="Brincos, Colares..." /></Field>
          <Field label="Status"><Select value={f.status} onChange={set("status")}><option value="ativo">Ativo</option><option value="pausado">Pausado</option><option value="esgotado">Esgotado</option></Select></Field>
          <Field label="Preço de venda (R$)"><Input required inputMode="decimal" value={f.price} onChange={set("price")} /></Field>
          <Field label="Custo (R$)" hint={margin !== null ? `Margem: ${pct(margin)}` : "Para calcular a margem"}><Input inputMode="decimal" value={f.cost} onChange={set("cost")} /></Field>
          <Field label="Estoque disponível"><Input inputMode="numeric" value={f.stock} onChange={set("stock")} /></Field>
          <Field label="Unidades vendidas"><Input inputMode="numeric" value={f.unitsSold} onChange={set("unitsSold")} /></Field>
          <Field label="Data de entrada"><Input type="date" required value={f.entryDate} onChange={set("entryDate")} /></Field>
          <Field label="URL da foto"><Input type="url" value={f.photoUrl} onChange={set("photoUrl")} placeholder="https://..." /></Field>
        </div>
        <datalist id="cats">{["Brincos", "Colares", "Pulseiras", "Anéis", "Bolsas", "Óculos", "Relógios", "Cabelo", "Kits", "Presentes"].map((c) => <option key={c} value={c} />)}</datalist>
        <Field label="Descrição"><Textarea value={f.description} onChange={set("description")} /></Field>
        <Notice>O upload de fotos direto pelo sistema chega com o Estúdio Criativo (Fase 2). Por enquanto, cole o link de uma foto já publicada.</Notice>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button><Button type="submit">Salvar</Button></div>
      </form>
    </Modal>
  );
}
