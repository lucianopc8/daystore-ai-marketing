-- Fase 2: CRM (estágio, interesse, produtos vistos, histórico de compras) e resultados por conteúdo.
alter table contacts add column if not exists stage text not null default 'lead-novo'
  check (stage in ('lead-novo','interessado','cliente','vip','inativo'));
alter table contacts add column if not exists interest text not null default '';
alter table contacts add column if not exists products_viewed jsonb not null default '[]';
alter table contacts add column if not exists purchase_log jsonb not null default '[]';

alter table calendar add column if not exists result_views integer not null default 0;
alter table calendar add column if not exists result_engagement integer not null default 0;
alter table calendar add column if not exists result_sales integer not null default 0;
alter table calendar add column if not exists result_notes text not null default '';
