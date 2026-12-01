# DAY STORE – AI MARKETING CENTER

Gerente de marketing com IA da **Day Store Acessórios**. Responde todo dia à pergunta:
**"O que eu preciso fazer hoje para vender mais na Day Store?"**

Next.js 15 · React 19 · TypeScript · Tailwind CSS · Supabase · Claude (Anthropic)

## Módulos

| Módulo | O que já funciona |
|---|---|
| **Dashboard** | Briefing diário da IA (o que postar, produto, Story, campanha com alerta, WhatsApp, anúncio, prioridade e tarefas), 12 indicadores com comparação ao período anterior, filtros (hoje, 7 dias, 30 dias, este mês, mês anterior, personalizado), gráficos de vendas por dia/semana/mês, Instagram, campanhas e origem das clientes, campanhas ativas, tarefas do dia, próximos 7 dias, produtos mais divulgados e mais vendidos, registro manual de resultados |
| **Marketing IA** | Botão **ANALISAR MINHA LOJA** (diagnóstico, problemas, oportunidades, produtos, estratégia, plano de hoje e 7 dias), 12 perguntas rápidas ao gerente, histórico de relatórios, copiar e imprimir |
| **Instagram** | 9 tipos de post de feed, sequência estratégica de 5 Stories, roteiros de Reels (7 tipos) com cenas, texto na tela, narração, áudio e CTA, gerador de legendas com hashtags; copiar, salvar na biblioteca e agendar no calendário |
| **WhatsApp** | 11 objetivos × 6 estilos de mensagem, contatos com segmentos e consentimento, campanhas com aprovação obrigatória (consentimento + opção de sair), envio manual pelo link oficial `wa.me` com mensagem personalizada, registro de "SAIR" |
| **Campanhas** | **CRIAR CAMPANHA COM IA** para 13 tipos (nome, objetivo, estratégia, público, produto, oferta, duração, calendário, post, Stories, Reels, WhatsApp, anúncio, CTA, métricas), ações enviadas ao calendário, resultados, ROAS, saúde da campanha e sugestão (continuar, pausar, ajustar...) |
| **Calendário** | Visão mensal e semanal, 7 tipos de conteúdo, 5 status (ideia → resultado analisado), montagem automática de 7 ou 30 dias pela IA com a lógica semanal da loja e datas comemorativas |
| **Estúdio Criativo** (Fase 2) | Upload da foto do produto (redimensionada no navegador e analisada pelo Claude), pacote com ideia de campanha, texto promocional, legenda e hashtags, 5 Stories, roteiro de Reels, criativo de anúncio, WhatsApp com opção de sair, composição visual, prompt de imagem e vídeo publicitário; **Criar campanha completa para este produto** (salva a campanha e envia as ações ao calendário); pacotes salvos |
| **Inteligência de produtos** (Fase 2) | Listas de potencial viral (com nota), maior margem, parados, para promoção, para campanhas e para kits; botão "Criar conteúdo" leva o produto ao Estúdio |
| **Clientes / CRM** (Fase 2) | Estágios lead novo, interessado, cliente, VIP e inativo com reclassificação sugerida pelas compras; interesse e produtos vistos; registro de compras (total, última compra, histórico); próxima ação por cliente respeitando o consentimento; plano por grupo com mensagens prontas; importação de lista (entra sem consentimento) |
| **Relatórios** (Fase 2) | Diário, semanal e mensal: resumo simples, o que funcionou, o que não funcionou, oportunidades e ações principais; números do período; ranking dos conteúdos publicados (resultados anotados no calendário); salvar, copiar e imprimir |
| Extras | Sinais de produtos e kits sugeridos; simulador de orçamento de anúncios com 3 cenários (projeção); notificações; configurações |

| **Publicidade** (Fase 3) | Plano de anúncio pela IA para Instagram, Facebook, Stories, Reels e WhatsApp (objetivo, público, região, idade, interesses, criativo, texto, título, CTA, orçamento diário, duração e estratégia de teste); resultados manuais com CTR, CPC, custo por conversa e ROAS; recomendação (continuar, pausar, ajustar público, trocar criativo, aumentar verba aos poucos, testar nova campanha); simulador de 3 cenários (projeção); dados reais da Meta Ads quando conectada. O sistema não publica anúncios sozinho |
| **Automações** (Fase 3) | 8 rotinas que ligam e desligam: produto novo → campanha, sexta → fim de semana, campanha fraca → alerta, produto parado → promoção, cliente inativa → recuperação, data comemorativa → plano, rotina diária de conteúdo e resumo semanal. Rodam uma vez por dia ao abrir o sistema (ou em "Executar agora"), nunca repetem a mesma ação, ignoram dados simulados e **não publicam nem enviam nada**: criam tarefas, rascunhos, ideias no calendário e relatórios |
| **Integrações** (Fase 3) | Instagram Graph API (seguidores, alcance e visualizações gravados como dado real), Meta Marketing API (leitura das campanhas dos últimos 7 dias) e WhatsApp Cloud API (verificação do número). Status, variáveis que faltam, passo a passo e botão "Testar conexão" em Configurações. Tokens só no servidor |
| **Análises avançadas** (Fase 3) | Em Relatórios: projeção do mês (marcada como projeção), funil do alcance ao pedido, desempenho por dia da semana, por tipo de conteúdo e por horário, clientes por comportamento (RFM) e curva ABC de produtos |
| **Estratégias de crescimento** (Fase 3) | Em Marketing IA: 11 estratégias (ticket médio, frequência, clientes novos, fidelização, desejo, escassez verdadeira, indicação, recuperação, conversão, WhatsApp e fluxo na loja), cada uma com objetivo, como executar, custo, dificuldade, resultado esperado, prazo e indicador; as indicadas pelos dados aparecem com ★ e viram tarefas com um clique |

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
2. Rode `supabase/migrations/0001_init.sql`, `0002_fase2.sql`, `0003_grants.sql` e `0004_fase3.sql` no SQL Editor (tabelas, índices e Row Level Security por usuário).
3. Defina `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Ao abrir o sistema, a tela de login aparece. Crie a conta da loja.

> O modo local grava em arquivo e serve para uso em um computador ou servidor com disco. Em hospedagens serverless (ex.: Vercel), use o Supabase.

## Qualidade

```bash
npm run typecheck   # TypeScript estrito
npm run lint
npm test            # 68 testes (métricas, motor de regras, CRM, relatórios, estúdio, WhatsApp, simulador, esquemas da IA)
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

## Próximos passos sugeridos
- Conectar a Meta (Configurações → Integrações) para trocar o registro manual por dados reais.
- Definir `ANTHROPIC_API_KEY` para o Claude assumir no lugar do motor de regras.
