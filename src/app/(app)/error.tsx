"use client";
import { useEffect } from "react";
import { Button } from "@/components/ui";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="flex flex-col items-center gap-3 py-20 text-center">
      <p className="font-serif text-2xl">Algo deu errado nesta tela</p>
      <p className="max-w-md text-sm text-ink-muted">O erro foi registrado. Tente novamente; se continuar, recarregue a página.</p>
      <Button onClick={reset}>Tentar de novo</Button>
    </div>
  );
}
