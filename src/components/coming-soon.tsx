import Link from "next/link";
import { Hourglass } from "lucide-react";

export function ComingSoon({ phase, title, description, features, available }: { phase: 2 | 3; title: string; description: string; features: string[]; available?: { href: string; label: string }[] }) {
  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-champagne-200 px-2.5 py-1 text-[11px] font-medium text-[#7a5a2b]">
          <Hourglass className="h-3 w-3" /> Em desenvolvimento · Fase {phase}
        </span>
        <h1 className="mt-3 font-serif text-2xl sm:text-3xl">{title}</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-muted">{description}</p>
      </div>
      <div className="rounded-2xl border border-blush-100 bg-white p-5 shadow-soft">
        <p className="mb-3 text-sm font-medium">O que este módulo vai fazer</p>
        <ul className="grid gap-2 text-sm text-ink-soft sm:grid-cols-2">
          {features.map((f) => (
            <li key={f} className="flex gap-2"><span className="text-rose-gold">◆</span>{f}</li>
          ))}
        </ul>
      </div>
      {available && available.length > 0 && (
        <div className="rounded-2xl border border-dashed border-blush-200 bg-blush-50/60 p-5">
          <p className="text-sm font-medium">Você já pode usar agora</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {available.map((a) => (
              <Link key={a.href} href={a.href} className="rounded-xl border border-blush-200 bg-white px-3 py-1.5 text-sm hover:border-rose-gold">{a.label}</Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
