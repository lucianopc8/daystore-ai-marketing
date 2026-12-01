-- Acesso da API às tabelas só para usuários logados. A proteção por usuário continua no RLS (owner_id = auth.uid()).
-- Necessário em projetos do Supabase criados sem "Grant API access to new tables automatically".
grant usage on schema public to authenticated;
grant select, insert, update, delete on products, metrics, campaigns, calendar, contacts, wa_campaigns, tasks, saved_contents, store_settings to authenticated;
revoke all on products, metrics, campaigns, calendar, contacts, wa_campaigns, tasks, saved_contents, store_settings from anon;
