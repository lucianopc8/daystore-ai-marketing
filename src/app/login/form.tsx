"use client";
import { useState } from "react";
import { Gem } from "lucide-react";
import { createSupabaseBrowser } from "@/lib/supabase/browser";
import { Button, Field, Input, ErrorBox } from "@/components/ui";

export function LoginForm({ url, anonKey }: { url: string; anonKey: string }) {
  const [mode, setMode] = useState<"entrar" | "criar">("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);
    const sb = createSupabaseBrowser(url, anonKey);
    const { error, data } =
      mode === "entrar" ? await sb.auth.signInWithPassword({ email, password }) : await sb.auth.signUp({ email, password });
    setLoading(false);
    if (error) return setError(error.message === "Invalid login credentials" ? "E-mail ou senha incorretos." : error.message);
    if (mode === "criar" && !data.session) return setInfo("Conta criada. Confirme pelo link enviado ao seu e-mail e depois entre.");
    window.location.href = "/";
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blush-50 via-white to-champagne-50 p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-3xl border border-blush-100 bg-white p-6 shadow-soft">
        <div className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-gold to-champagne-400 text-white"><Gem className="h-6 w-6" /></span>
          <h1 className="mt-3 font-serif text-2xl">DAY STORE</h1>
          <p className="text-xs uppercase tracking-[0.2em] text-ink-muted">AI Marketing Center</p>
        </div>
        <Field label="E-mail"><Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Senha"><Input type="password" required minLength={8} autoComplete={mode === "entrar" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        {error && <ErrorBox message={error} />}
        {info && <p className="text-sm text-emerald-700">{info}</p>}
        <Button type="submit" className="w-full" loading={loading}>{mode === "entrar" ? "Entrar" : "Criar conta"}</Button>
        <button type="button" className="w-full text-center text-xs text-rose-deep hover:underline" onClick={() => setMode(mode === "entrar" ? "criar" : "entrar")}>
          {mode === "entrar" ? "Primeiro acesso? Criar conta" : "Já tenho conta"}
        </button>
      </form>
    </div>
  );
}
