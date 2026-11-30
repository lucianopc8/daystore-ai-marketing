import { collections, isCollection } from "@/lib/schemas";
import { getRepository } from "@/lib/db";
import { handle, HttpError } from "@/lib/api";
import type { ZodObject, ZodRawShape } from "zod";

type Ctx = { params: Promise<{ collection: string; id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const { collection, id } = await params;
  return handle(`PATCH /data/${collection}`, async () => {
    if (!isCollection(collection)) throw new HttpError(404, "Coleção não encontrada");
    const body = await req.json().catch(() => {
      throw new HttpError(400, "JSON inválido");
    });
    const schema = collections[collection] as unknown as ZodObject<ZodRawShape>;
    // valida só os campos enviados, sem aplicar valores padrão aos ausentes
    const partial = schema.partial().parse(body) as Record<string, unknown>;
    for (const k of Object.keys(partial)) if (!(k in body)) delete partial[k];
    const updated = await getRepository().update(collection, id, partial);
    if (!updated) throw new HttpError(404, "Registro não encontrado");
    return updated;
  });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { collection, id } = await params;
  return handle(`DELETE /data/${collection}`, async () => {
    if (!isCollection(collection)) throw new HttpError(404, "Coleção não encontrada");
    const ok = await getRepository().remove(collection, id);
    if (!ok) throw new HttpError(404, "Registro não encontrado");
    return { ok };
  });
}
