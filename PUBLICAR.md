# Como publicar o Day Store AI Marketing Center (Vercel + Supabase)

Tempo estimado: 15 minutos. Tudo pode ser feito no plano gratuito (a IA da Anthropic é paga por uso).

## 1. Banco de dados e login (Supabase)
1. Entre em https://supabase.com e crie um projeto (região: São Paulo). Guarde a senha do banco.
2. No menu **SQL Editor**, clique em **New query**, cole todo o conteúdo de `supabase/migrations/0001_init.sql` e clique em **Run**. Depois faça o mesmo com `0002_fase2.sql` (campos do CRM e dos resultados por conteúdo) e `0003_grants.sql` (acesso da API só para usuários logados). Se você já publicou a Fase 1, rode só os dois últimos.
3. Em **Project Settings → API**, copie:
   - **Project URL** → será `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public key** → será `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. (Opcional, para entrar mais rápido) Em **Authentication → Sign In / Providers → Email**, desligue **Confirm email**.

## 2. Chave da IA (Anthropic)
1. Entre em https://console.anthropic.com, adicione créditos em **Billing**.
2. Em **API Keys**, crie uma chave → será `ANTHROPIC_API_KEY`.
   Sem esta chave o sistema funciona com o motor de regras interno.

## 3. Publicar (Vercel)
1. Entre em https://vercel.com com a sua conta do GitHub.
2. **Add New → Project** e importe `daystore-ai-marketing`.
3. Em **Environment Variables**, adicione as três variáveis acima.
4. Clique em **Deploy**. Ao terminar, a Vercel mostra o endereço (ex.: `daystore-ai-marketing.vercel.app`).

## 4. Último ajuste no Supabase
Em **Authentication → URL Configuration**, coloque o endereço da Vercel em **Site URL**.

## 5. Primeiro acesso
Abra o endereço, clique em **Primeiro acesso? Criar conta**, crie o login da loja e preencha **Configurações → Perfil da loja**.

> Nunca coloque as chaves no código nem envie para o GitHub. Elas ficam só nas variáveis de ambiente da Vercel.
