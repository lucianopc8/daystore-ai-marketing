import { collections, isCollection } from "@/lib/schemas";
import { getRepository } from "@/lib/db";
import { handle, HttpError } from "@/lib/api";

type Ctx = { params: Promise<{ collection: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { collection } = await params;
  return handle(`GET /data/${collection}`, async () => {
    if (!isCollection(collection)) throw new HttpError(404, "Coleção não encontrada");
    return getRepository().list(collection);
  });
}

export async function POST(req: Request, { params }: Ctx) {
  const { collection } = await params;
  return handle(`POST /data/${collection}`, async () => {
    if (!isCollection(collection)) throw new HttpError(404, "Coleção não encontrada");
    const body = await req.json().catch(() => {
      throw new HttpError(400, "JSON inválido");
    });
    const schema = collections[collection];
    const check = (row: Record<string, unknown>) => {
      if (collection === "campaigns" && String(row.endDate) < String(row.startDate)) throw new HttpError(400, "A data de fim deve ser depois da data de início");
      return row;
    };
    if (Array.isArray(body)) {
      if (body.length > 200) throw new HttpError(400, "Máximo de 200 itens por vez");
      const rows = body.map((b) => check(schema.parse(b) as Record<string, unknown>));
      return getRepository().createMany(collection, rows);
    }
    return getRepository().create(collection, check(schema.parse(body) as Record<string, unknown>));
  });
}
