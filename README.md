# DAY STORE – AI MARKETING CENTER

Gerente de marketing com IA da **Day Store Acessórios**. Responde todo dia à pergunta:
**"O que eu preciso fazer hoje para vender mais na Day Store?"**

Next.js 15 · React 19 · TypeScript · Tailwind CSS · Supabase · Claude (Anthropic)

## Fase 1 (esta versão)

| Módulo | O que já funciona |
|---|---|
| **Dashboard** | Briefing diário da IA (o que postar, produto, Story, campanha com alerta, WhatsApp, anúncio, prioridade e tarefas), 12 indicadores com comparação ao período anterior, filtros (hoje, 7 dias, 30 dias, este mês, mês anterior, personalizado), gráficos de vendas por dia/semana/mês, Instagram, campanhas e origem das clientes, campanhas ativas, tarefas do dia, próximos 7 dias, produtos mais divulgados e mais vendidos, registro manual de resultados |
| **Marketing IA** | Botão **ANALISAR MINHA LOJA** (diagnóstico, problemas, oportunidades, produtos, estratégia, plano de hoje e 7 dias), 12 perguntas rápidas ao gerente, histórico de relatórios, copiar e imprimir |
| **Instagram** | 9 tipos de post de feed, sequência estratégica de 5 Stories, roteiros de Reels (7 tipos) com cenas, texto na tela, narração, áudio e CTA, gerador de legendas com hashtags; copiar, salvar na biblioteca e agendar no calendário |
| **WhatsApp** | 11 objetivos × 6 estilos de mensagem, contatos com segmentos e consentimento, campanhas com aprovação obrigatória (consentimento + opção de sair), envio manual pelo link oficial `wa.me` com mensagem personalizada, registro de "SAIR" |
| **Campanhas** | **CRIAR CAMPANHA COM IA** para 13 tipos (nome, objetivo, estratégia, público, produto, oferta, duração, calendário, post, Stories, Reels, WhatsApp, anúncio, CTA, métricas), ações enviadas ao calendário, resultados, ROAS, saúde da campanha e sugestão (continuar, pausar, ajustar...) |
| **Calendário** | Visão mensal e semanal, 7 tipos de conteúdo, 5 status (ideia → resultado analisado), montagem automática de 7 ou 30 dias pela IA com a lógica semanal da loja e datas comemorativas |
| Extras | Catálogo de produtos com sinais (parado, alta margem, novo, mais vendido, últimas unidades, potencial viral) e kits sugeridos; simulador de orçamento de anúncios com 3 cenários (projeção); notificações; configurações |

Publicidade (completa), Estúdio Criativo, CRM, Relatórios e Automações aparecem no menu marcados como **Fase 2/3**, com o que já pode ser usado hoje.

## Honestidade dos dados

Todo dado tem origem marcada: **real** (integração), **manual** (digitado), **simulado** (exemplo, apagável em Configurações) ou **projeção** (estimativa). Dados simulados aparecem com selo, podem ser ocultados no dashboard e a IA é instruída a nunca tratá-los como resultado. Contatos simulados usam números inexistentes e ficam bloqueados para envio.

Todo conteúdo gerado mostra se veio do **Claude** ou do **motor de regras** interno (usado quando não há chave de API ou se a IA falhar).

## Rodar localmente

```bash
npm install
cp .env.example .env.local   # opcional: preencha ANTHROPIC_API_KEY
npm run dev                  # http://localhost:3000
```

Passo a passo de publicação: veja [PUBLICAR.md](PUBLICAR.md).

Sem variáveis de ambiente o sistema funciona em **modo local**: dados em `.data/db.json`, sem login, IA pelo motor de regras.

### Ativar a IA (Claude)
Defina `ANTHROPIC_API_KEY` (e opcionalmente `AI_MODEL`, padrão `claude-opus-5-5`). A chave fica só no servidor. Saídas estruturadas validadas por esquema, com *fallback* automático do servidor da Anthropic em caso de recusa e queda para o motor de regras em caso de erro.

### Ativar banco e login (Supabase)
1. Crie um projeto em supabase.com.
2. Rode `supabase/migrations/0001_init.sql` no SQL Editor (tabelas, índices e Row Level Security por usuário).
3. Defina `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Ao abrir o sistema, a tela de login aparece. Crie a conta da loja.

> O modo local grava em arquivo e serve para uso em um computador ou servidor com disco. Em hospedagens serverless (ex.: Vercel), use o Supabase.

## Qualidade

```bash
npm run typecheck   # TypeScript estrito
npm run lint
npm test            # 43 testes (métricas, motor de regras, WhatsApp, simulador, esquemas da IA)
npm run build
```

## Arquitetura

```
src/
  app/(app)/…            telas (dashboard, marketing-ia, instagram, whatsapp, campanhas, calendario, …)
  app/api/data/…         CRUD genérico validado com Zod
  app/api/ai             geração com IA (Claude ou motor de regras)
  lib/schemas.ts         modelo de dados e validação
  lib/db/                repositório: local (arquivo) ou Supabase
  lib/ai/                contexto do negócio, prompts, Claude, motor de regras
  lib/metrics.ts         períodos, KPIs, séries, saúde de campanhas
supabase/migrations/     esquema SQL + RLS
tests/                   testes unitários (Vitest)
```

## Próximas fases
- **Fase 2:** Estúdio Criativo (upload de foto, campanha completa por produto), inteligência de produtos completa, CRM com próxima ação por cliente, relatórios diário/semanal/mensal.
- **Fase 3:** Gestor de publicidade Meta Ads, integrações oficiais (Instagram Graph API, Marketing API, WhatsApp Cloud API), automações liga/desliga, análises avançadas.
