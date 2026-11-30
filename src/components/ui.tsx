"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import clsx from "clsx";
import { Check, Copy, Loader2, X, Sparkles, Cpu, AlertTriangle, Info } from "lucide-react";
import type { DataSource } from "@/lib/schemas";

/* ---------------- Botões ---------------- */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger" | "gold"; size?: "sm" | "md" | "lg"; loading?: boolean; icon?: ReactNode };
export function Button({ variant = "primary", size = "md", loading, icon, className, children, disabled, ...rest }: BtnProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-gold/50 disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" && "px-3 py-1.5 text-xs",
        size === "md" && "px-4 py-2 text-sm",
        size === "lg" && "px-5 py-3 text-sm tracking-wide",
        variant === "primary" && "bg-ink text-white hover:bg-ink-soft",
        variant === "gold" && "bg-gradient-to-r from-rose-gold to-champagne-400 text-white shadow-soft hover:brightness-105",
        variant === "secondary" && "border border-blush-200 bg-white text-ink hover:bg-blush-50",
        variant === "ghost" && "text-ink-muted hover:bg-blush-50 hover:text-ink",
        variant === "danger" && "border border-red-200 bg-white text-red-700 hover:bg-red-50",
        className,
      )}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  );
}

/* ---------------- Cartões ---------------- */
export function Card({ className, children, title, action, subtitle }: { className?: string; children: ReactNode; title?: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <section className={clsx("rounded-2xl border border-blush-100 bg-white p-4 shadow-soft sm:p-5", className)}>
      {(title || action) && (
        <header className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            {title && <h2 className="font-serif text-lg text-ink">{title}</h2>}
            {subtitle && <p className="text-xs text-ink-muted">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-serif text-2xl text-ink sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/* ---------------- Selos ---------------- */
export function Badge({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "rose" | "gold" | "green" | "red" | "blue" | "dark"; className?: string }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium",
        tone === "neutral" && "bg-champagne-100 text-ink-soft",
        tone === "rose" && "bg-blush-100 text-rose-deep",
        tone === "gold" && "bg-champagne-200 text-[#7a5a2b]",
        tone === "green" && "bg-emerald-50 text-emerald-700",
        tone === "red" && "bg-red-50 text-red-700",
        tone === "blue" && "bg-sky-50 text-sky-700",
        tone === "dark" && "bg-ink text-white",
        className,
      )}
    >
      {children}
    </span>
  );
}

const SOURCE_INFO: Record<DataSource, { label: string; tone: "green" | "blue" | "gold" | "rose"; hint: string }> = {
  real: { label: "Dado real", tone: "green", hint: "Vindo de integração oficial" },
  manual: { label: "Manual", tone: "blue", hint: "Inserido pela equipe" },
  simulado: { label: "Simulado", tone: "gold", hint: "Exemplo, não é resultado real" },
  projecao: { label: "Projeção", tone: "rose", hint: "Estimativa, não é garantia" },
};
export function SourceBadge({ source }: { source: DataSource }) {
  const s = SOURCE_INFO[source];
  return (
    <Badge tone={s.tone}>
      <span title={s.hint}>{s.label}</span>
    </Badge>
  );
}

export function EngineBadge({ engine }: { engine: "claude" | "regras" }) {
  return engine === "claude" ? (
    <Badge tone="rose">
      <Sparkles className="h-3 w-3" /> Gerado por IA (Claude)
    </Badge>
  ) : (
    <Badge tone="neutral">
      <Cpu className="h-3 w-3" /> Motor de regras (IA não conectada)
    </Badge>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn"; children: ReactNode }) {
  return (
    <div className={clsx("flex gap-2 rounded-xl border px-3 py-2 text-xs leading-relaxed", tone === "warn" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-blush-200 bg-blush-50 text-ink-soft")}>
      {tone === "warn" ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> : <Info className="mt-0.5 h-4 w-4 shrink-0 text-rose-gold" />}
      <div>{children}</div>
    </div>
  );
}

/* ---------------- Formulários ---------------- */
const fieldCls = "w-full rounded-xl border border-blush-200 bg-white px-3 py-2 text-sm text-ink placeholder:text-ink-muted/60 focus:border-rose-gold focus:outline-none focus:ring-2 focus:ring-rose-gold/20";
export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={clsx("block", className)}>
      <span className="mb-1 block text-xs font-medium text-ink-soft">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-ink-muted">{hint}</span>}
    </label>
  );
}
export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={clsx(fieldCls, p.className)} />;
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={3} {...p} className={clsx(fieldCls, p.className)} />;
export const Select = ({ children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => (
  <select {...p} className={clsx(fieldCls, "pr-8", p.className)}>
    {children}
  </select>
);

/* ---------------- Modal ---------------- */
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div onMouseDown={(e) => e.stopPropagation()} className={clsx("max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl", wide ? "sm:max-w-3xl" : "sm:max-w-lg")}>
        <div className="mb-4 flex items-center justify-between gap-4">
          <h3 className="font-serif text-xl text-ink">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-ink-muted hover:bg-blush-50" aria-label="Fechar">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ---------------- Utilidades ---------------- */
export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 py-6 text-sm text-ink-muted">
      <Loader2 className="h-4 w-4 animate-spin text-rose-gold" /> {label ?? "Carregando..."}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("animate-pulse rounded-xl bg-blush-50", className)} />;
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-blush-200 bg-blush-50/50 px-6 py-10 text-center">
      {icon && <div className="mb-3 text-rose-gold">{icon}</div>}
      <p className="font-medium text-ink">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-ink-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      <span>{message}</span>
      {onRetry && (
        <Button size="sm" variant="danger" onClick={onRetry}>
          Tentar de novo
        </Button>
      )}
    </div>
  );
}

export function CopyButton({ text, label = "Copiar" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  const toast = useToast();
  return (
    <Button
      size="sm"
      variant="secondary"
      icon={done ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          toast("Não foi possível copiar. Selecione o texto e copie manualmente.", "error");
        }
      }}
    >
      {done ? "Copiado!" : label}
    </Button>
  );
}

/* ---------------- Toast ---------------- */
type ToastItem = { id: number; text: string; kind: "ok" | "error" };
const ToastCtx = createContext<(text: string, kind?: "ok" | "error") => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((text: string, kind: "ok" | "error" = "ok") => {
    const id = Date.now() + Math.random();
    setItems((p) => [...p, { id, text, kind }]);
    setTimeout(() => setItems((p) => p.filter((t) => t.id !== id)), kind === "error" ? 6000 : 3000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex max-w-[calc(100vw-2rem)] flex-col gap-2" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={clsx("pointer-events-auto rounded-xl px-4 py-3 text-sm shadow-lg", t.kind === "error" ? "bg-red-600 text-white" : "bg-ink text-white")}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function Tabs<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-blush-50 p-1" role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx("whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition", value === o.value ? "bg-white text-ink shadow-sm" : "text-ink-muted hover:text-ink")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
