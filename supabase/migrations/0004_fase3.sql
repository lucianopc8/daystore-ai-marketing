-- Fase 3: anúncios (Meta Ads) e histórico das automações.
create table if not exists ads (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  objective text not null,
  placements jsonb not null default '[]',
  product_id uuid references products(id) on delete set null,
  product_name text not null default '',
  status text not null default 'rascunho' check (status in ('rascunho','ativo','pausado','encerrado')),
  daily_budget numeric(12,2) not null default 20,
  start_date date not null,
  days integer not null default 7,
  plan jsonb,
  plan_engine text not null default 'manual',
  results_source data_source not null default 'manual',
  spend numeric(12,2) not null default 0,
  impressions integer not null default 0,
  clicks integer not null default 0,
  conversations integer not null default 0,
  sales integer not null default 0,
  revenue numeric(12,2) not null default 0,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists automation_runs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  automation_id text not null,
  key text not null,
  date date not null,
  summary text not null default '',
  ref_type text not null default 'none',
  ref_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, key)
);

do $$
declare t text;
begin
  foreach t in array array['ads','automation_runs']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists owner_all on %I', t);
    execute format('create policy owner_all on %I for all using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t);
  end loop;
end $$;

grant select, insert, update, delete on ads, automation_runs to authenticated;
revoke all on ads, automation_runs from anon;
