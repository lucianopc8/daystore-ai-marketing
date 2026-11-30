"use client";
import { useCollection } from "@/lib/client/api";
import { brl } from "@/lib/metrics";
import { Field, Input, Select, Textarea } from "./ui";

export type ProductRef = { productId?: string; productName?: string; details?: string };

export function ProductPicker({ value, onChange }: { value: ProductRef; onChange: (v: ProductRef) => void }) {
  const { items } = useCollection("products");
  const mode = value.productId ? "catalogo" : value.productName !== undefined ? "livre" : "auto";
  return (
    <div className="space-y-3">
      <Field label="Produto">
        <Select
          value={value.productId ?? (mode === "livre" ? "__livre" : "")}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "") onChange({ details: value.details });
            else if (v === "__livre") onChange({ productName: "", details: value.details });
            else onChange({ productId: v, details: value.details });
          }}
        >
          <option value="">Deixar a IA escolher o melhor produto</option>
          {items.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {brl(p.price)} {p.source === "simulado" ? "(simulado)" : ""}
            </option>
          ))}
          <option value="__livre">Outro (digitar nome)</option>
        </Select>
      </Field>
      {mode === "livre" && (
        <Field label="Nome do produto">
          <Input value={value.productName ?? ""} maxLength={120} onChange={(e) => onChange({ ...value, productName: e.target.value })} placeholder="Ex.: Brinco gota cristal" />
        </Field>
      )}
      <Field label="Detalhes (opcional)" hint="Material, cores, ocasião, condição especial...">
        <Textarea value={value.details ?? ""} maxLength={600} onChange={(e) => onChange({ ...value, details: e.target.value })} rows={2} />
      </Field>
    </div>
  );
}

export function cleanRef(r: ProductRef): ProductRef {
  return {
    productId: r.productId || undefined,
    productName: r.productName?.trim() || undefined,
    details: r.details?.trim() || undefined,
  };
}
