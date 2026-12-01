"use client";
import Link from "next/link";
import { runAutomations } from "@/lib/client/automations";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";
import {
  LayoutDashboard, Sparkles, Camera, MessageCircle, Megaphone, BarChart3, Palette, Package, Users, CalendarDays,
  FileText, Workflow, Settings, Menu, X, Bell, Gem,
} from "lucide-react";
import { useCollection, useStatus } from "@/lib/client/api";
import { campaignHealth, formatDateBR, todayISO } from "@/lib/metrics";
import { upcomingDates } from "@/lib/ai/context";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/marketing-ia", label: "Marketing IA", icon: Sparkles },
  { href: "/instagram", label: "Instagram", icon: Camera },
  { href: "/whatsapp", label: "WhatsApp", icon: MessageCircle },
  { href: "/campanhas", label: "Campanhas", icon: Megaphone },
  { href: "/publicidade", label: "Publicidade", icon: BarChart3 },
  { href: "/estudio", label: "Estúdio Criativo", icon: Palette },
  { href: "/produtos", label: "Produtos", icon: Package },
  { href: "/clientes", label: "Clientes / CRM", icon: Users },
  { href: "/calendario", label: "Calendário", icon: CalendarDays },
  { href: "/relatorios", label: "Relatórios", icon: FileText },
  { href: "/automacoes", label: "Automações", icon: Workflow },
  { href: "/configuracoes", label: "Configurações", icon: Settings },
];

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5 px-2">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-gold to-champagne-400 text-white shadow-soft">
        <Gem className="h-5 w-5" />
      </span>
      <span className="leading-tight">
        <span className="block font-serif text-lg tracking-wide text-white">DAY STORE</span>
        <span className="block text-[10px] uppercase tracking-[0.2em] text-champagne-300">AI Marketing Center</span>
      </span>
    </Link>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav className="mt-6 flex flex-col gap-0.5">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={clsx(
              "group flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition",
              active ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white",
            )}
          >
            <Icon className={clsx("h-4 w-4", active ? "text-rose-light" : "text-white/50 group-hover:text-rose-light")} />
            <span className="flex-1">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function StatusFooter() {
  const status = useStatus();
  if (!status) return null;
  return (
    <div className="mt-auto space-y-1.5 rounded-xl bg-white/5 p-3 text-[11px] text-white/60">
      <div className="flex items-center gap-2">
        <span className={clsx("h-2 w-2 rounded-full", status.ai.connected ? "bg-emerald-400" : "bg-amber-400")} />
        IA: {status.ai.connected ? "Claude conectado" : "motor de regras"}
      </div>
      <div className="flex items-center gap-2">
        <span className={clsx("h-2 w-2 rounded-full", status.database === "supabase" ? "bg-emerald-400" : "bg-amber-400")} />
        Banco: {status.database === "supabase" ? "Supabase" : "local (sem login)"}
      </div>
      <div className="flex items-center gap-2">
        <span className={clsx("h-2 w-2 rounded-full", status.meta || status.instagram ? "bg-emerald-400" : "bg-white/30")} />
        Meta: {status.meta || status.instagram ? "configurada" : "pendente"} · WhatsApp API: {status.whatsappApi ? "configurada" : "pendente"}
      </div>
    </div>
  );
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { items: campaigns } = useCollection("campaigns");
  const { items: tasks } = useCollection("tasks");
  const today = todayISO();
  const notes = useMemo(() => {
    const list: { text: string; href: string }[] = [];
    campaigns.forEach((c) => {
      const h = campaignHealth(c, today);
      if (h.level === "atencao") list.push({ text: `Campanha "${c.name}": ${h.reason}`, href: `/campanhas/${c.id}` });
    });
    const due = tasks.filter((t) => t.status !== "feita" && t.date <= today);
    if (due.length) list.push({ text: `${due.length} tarefa(s) para hoje ou atrasadas`, href: "/#tarefas" });
    upcomingDates(today, 30).forEach((d) => list.push({ text: `${d.name} em ${d.daysLeft} dias (${formatDateBR(d.date)})`, href: "/campanhas" }));
    return list;
  }, [campaigns, tasks, today]);

  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="relative rounded-xl p-2 text-ink-muted hover:bg-blush-50 hover:text-ink" aria-label="Notificações">
        <Bell className="h-5 w-5" />
        {notes.length > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-gold px-1 text-[10px] text-white">{notes.length}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-blush-100 bg-white p-2 shadow-xl">
          <p className="px-2 py-1 text-xs font-medium uppercase tracking-wider text-ink-muted">Notificações</p>
          {notes.length === 0 && <p className="px-2 py-3 text-sm text-ink-muted">Tudo em dia por aqui. ✨</p>}
          {notes.map((n, i) => (
            <Link key={i} href={n.href} onClick={() => setOpen(false)} className="block rounded-xl px-2 py-2 text-sm text-ink-soft hover:bg-blush-50">
              {n.text}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  const [dateLabel, setDateLabel] = useState("");
  useEffect(() => {
    const s = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });
    setDateLabel(s.charAt(0).toUpperCase() + s.slice(1));
  }, []);

  // Automações: rodam uma vez por dia, quando o sistema é aberto neste navegador.
  useEffect(() => {
    const today = todayISO();
    let last: string | null = null;
    try { last = localStorage.getItem("ds-automations-day"); } catch {}
    if (last === today) return;
    const t = setTimeout(() => {
      runAutomations()
        .then(() => { try { localStorage.setItem("ds-automations-day", today); } catch {} })
        .catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="min-h-screen lg:pl-64">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-y-auto bg-ink p-4 scrollbar-thin lg:flex">
        <Brand />
        <NavList />
        <StatusFooter />
      </aside>

      {/* Drawer mobile */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-ink/50" />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col overflow-y-auto bg-ink p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <Brand />
              <button onClick={() => setOpen(false)} className="rounded-lg p-1 text-white/70" aria-label="Fechar menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            <NavList onNavigate={() => setOpen(false)} />
            <StatusFooter />
          </aside>
        </div>
      )}

      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-blush-100 bg-[#FDF9F8]/85 px-4 py-3 backdrop-blur sm:px-6">
        <div className="flex items-center gap-3">
          <button onClick={() => setOpen(true)} className="rounded-xl p-2 text-ink hover:bg-blush-50 lg:hidden" aria-label="Abrir menu">
            <Menu className="h-5 w-5" />
          </button>
          <p className="text-sm text-ink-muted">{dateLabel}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/marketing-ia" className="hidden items-center gap-1.5 rounded-xl bg-blush-100 px-3 py-1.5 text-xs font-medium text-rose-deep hover:bg-blush-200 sm:flex">
            <Sparkles className="h-3.5 w-3.5" /> Perguntar à IA
          </Link>
          <Notifications />
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8">{children}</main>
    </div>
  );
}
