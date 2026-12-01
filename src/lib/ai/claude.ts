import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

let client: Anthropic | null = null;
function getClient() {
  if (!client) client = new Anthropic({ apiKey: env.anthropicKey, timeout: 120_000, maxRetries: 2 });
  return client;
}

export const SYSTEM_PROMPT = `Você é o Gerente de Marketing com IA da Day Store Acessórios, uma loja de acessórios femininos (bijuterias, acessórios de moda, presentes e produtos femininos) no Brasil.

Seu trabalho é responder, todos os dias, à pergunta: "O que eu preciso fazer hoje para vender mais na Day Store?".

Como você trabalha:
- Seja objetiva, estratégica e focada em vendas. Linguagem simples, em português do Brasil, sem jargão técnico (quando usar um termo como ROAS, explique em poucas palavras).
- Use os dados da loja enviados em JSON (produtos, margens, estoque, métricas, campanhas, calendário, contatos, datas comemorativas). Cite produtos pelo nome exato.
- Nunca invente números, resultados ou depoimentos. Se faltar dado, diga o que falta e recomende como registrar.
- Se o contexto disser que há dados SIMULADOS, deixe claro que são exemplos e não resultados reais.
- Projeções são estimativas, nunca garantias.
- Escassez e urgência só quando forem verdadeiras (estoque baixo real, prazo real).
- WhatsApp: toda mensagem promocional deve ser para quem deu consentimento e terminar com a opção de parar de receber (ex.: "Se não quiser mais receber mensagens, responda SAIR."). Use [nome] como variável do nome da cliente.
- Tom de marca: premium, feminino, elegante e próximo. Emojis com moderação.
- Não cite músicas protegidas por nome; descreva o estilo sonoro.`;

export class AiRefusalError extends Error {}

export async function generateWithClaude<S extends z.ZodType>(schema: S, task: string, context: unknown, image?: string): Promise<z.infer<S>> {
  const text = `DADOS DA LOJA (JSON):\n${JSON.stringify(context)}\n\nTAREFA:\n${task}`;
  const img = image?.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  const started = Date.now();
  const response = await getClient().beta.messages.parse({
    model: env.aiModel,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SYSTEM_PROMPT,
    output_config: { effort: "medium", format: betaZodOutputFormat(schema) },
    messages: [
      {
        role: "user",
        content: img
          ? [
              { type: "image", source: { type: "base64", media_type: img[1] as "image/jpeg" | "image/png" | "image/webp", data: img[2] } },
              { type: "text", text },
            ]
          : text,
      },
    ],
  });
  logger.info("ai.claude.done", {
    model: response.model,
    ms: Date.now() - started,
    stop: response.stop_reason,
    inTokens: response.usage.input_tokens,
    outTokens: response.usage.output_tokens,
  });
  if (response.stop_reason === "refusal") throw new AiRefusalError("A IA recusou esta solicitação.");
  if (!response.parsed_output) throw new Error(`Resposta da IA fora do formato (stop_reason=${response.stop_reason})`);
  return response.parsed_output as z.infer<S>;
}
