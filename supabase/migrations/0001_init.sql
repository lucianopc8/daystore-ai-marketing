-- DAY STORE – AI MARKETING CENTER
-- Esquema inicial. Rode no SQL Editor do Supabase (ou `supabase db push`).
-- Cada tabela pertence ao usuário autenticado (owner_id) e é protegida por RLS.

create extension if not exists "pgcrypto";

do $$ begin
  create type data_source as enum ('real', 'manual', 'simulado', 'projecao');
exception when duplicate_object then null; end $$;

-- Produtos -------------------------------------------------------------
create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  category text not null,
  price numeric(12,2) not null default 0 check (price >= 0),
  cost numeric(12,2) not null default 0 check (cost >= 0),
  stock integer not null default 0 check (stock >= 0),
  units_sold integer not null default 0 check (units_sold >= 0),
  entry_date date not null,
  status text not null default 'ativo' check (status in ('ativo','pausado','esgotado')),
  description text not null default '',
  photo_url text not null default '',
  source data_source not null default 'manual',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Métricas diárias ------------------------------------------------------
create table if not exists metrics (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  source data_source not null default 'manual',
  revenue numeric(12,2) not null default 0,
  orders integer not null default 0,
  new_customers integer not null default 0,
  reach integer not null default 0,
  ig_views integer not null default 0,
  ig_followers integer not null default 0,
  engagement integer not null default 0,
  whatsapp_clicks integer not null default 0,
  leads integer not null default 0,
  ad_spend numeric(12,2) not null default 0,
  origin_instagram integer not null default 0,
  origin_whatsapp integer not null default 0,
  origin_loja integer not null default 0,
  origin_indicacao integer not null default 0,
  origin_anuncio integer not null default 0,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists metrics_owner_date on metrics(owner_id, date);

-- Campanhas -------------------------------------------------------------
create table if not exists campaigns (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  type text not null,
  status text not null default 'rascunho' check (status in ('rascunho','ativa','pausada','encerrada')),
  start_date date not null,
  end_date date not null,
  product_ids jsonb not null default '[]',
  budget numeric(12,2) not null default 0,
  results_source data_source not null default 'manual',
  revenue numeric(12,2) not null default 0,
  spend numeric(12,2) not null default 0,
  leads integer not null default 0,
  sales integer not null default 0,
  reach integer not null default 0,
  plan jsonb,
  plan_engine text not null default 'manual',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

-- Calendário de marketing ----------------------------------------------
create table if not exists calendar (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  time text not null default '',
  kind text not null check (kind in ('post','story','reels','campanha','promocao','anuncio','whatsapp')),
  title text not null,
  description text not null default '',
  status text not null default 'ideia' check (status in ('ideia','planejado','produzido','publicado','analisado')),
  campaign_id uuid references campaigns(id) on delete set null,
  product_id uuid references products(id) on delete set null,
  origin text not null default 'manual',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists calendar_owner_date on calendar(owner_id, date);

-- Contatos (consentimento obrigatório para WhatsApp) --------------------
create table if not exists contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  phone text not null,
  segment text not null default 'novo' check (segment in ('novo','recente','vip','inativo','frequente')),
  opt_in boolean not null default false,
  opt_in_date text not null default '',
  opt_out boolean not null default false,
  last_purchase text not null default '',
  total_spent numeric(12,2) not null default 0,
  purchases integer not null default 0,
  products_bought jsonb not null default '[]',
  origin text not null default '',
  notes text not null default '',
  source data_source not null default 'manual',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, phone)
);

-- Campanhas de WhatsApp -------------------------------------------------
create table if not exists wa_campaigns (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  segment text not null,
  product_name text not null default '',
  message text not null,
  scheduled_date text not null default '',
  status text not null default 'rascunho',
  sent_contact_ids jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Tarefas ---------------------------------------------------------------
create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  type text not null default 'outro',
  priority text not null default 'media' check (priority in ('alta','media','baixa')),
  date date not null,
  status text not null default 'pendente' check (status in ('pendente','fazendo','feita')),
  assignee text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Conteúdos gerados salvos ---------------------------------------------
create table if not exists saved_contents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  module text not null,
  kind text not null,
  title text not null,
  payload jsonb,
  engine text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Configurações da loja (1 linha por usuário) --------------------------
create table if not exists store_settings (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

-- RLS: cada usuário só enxerga e altera os próprios dados ---------------
do $$
declare t text;
begin
  foreach t in array array['products','metrics','campaigns','calendar','contacts','wa_campaigns','tasks','saved_contents','store_settings']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists owner_all on %I', t);
    execute format('create policy owner_all on %I for all using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t);
  end loop;
end $$;
