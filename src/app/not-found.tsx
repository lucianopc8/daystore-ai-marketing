import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="font-serif text-3xl">Página não encontrada</p>
      <Link href="/" className="text-sm text-rose-deep underline">Voltar ao dashboard</Link>
    </div>
  );
}
