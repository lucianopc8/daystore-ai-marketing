import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { NotAuthenticatedError, StorageNotConfiguredError } from "@/lib/db";
import { logger } from "@/lib/logger";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Envolve um handler de rota com tratamento de erros padronizado e logs. */
export async function handle(name: string, fn: () => Promise<unknown>) {
  const started = Date.now();
  try {
    const data = await fn();
    logger.info("api.ok", { route: name, ms: Date.now() - started });
    return NextResponse.json({ data });
  } catch (error) {
    if (error instanceof ZodError) {
      const issues = error.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
      logger.warn("api.validation", { route: name, issues });
      return NextResponse.json({ error: "Dados inválidos", issues }, { status: 400 });
    }
    if (error instanceof NotAuthenticatedError) return NextResponse.json({ error: error.message }, { status: 401 });
    if (error instanceof StorageNotConfiguredError) return NextResponse.json({ error: error.message }, { status: 503 });
    if (error instanceof HttpError) return NextResponse.json({ error: error.message }, { status: error.status });
    logger.error("api.error", { route: name, error });
    return NextResponse.json({ error: "Erro interno. Tente novamente em instantes." }, { status: 500 });
  }
}
