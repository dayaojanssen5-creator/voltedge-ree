-- Run in the project's Supabase SQL editor. No existing tables are modified.
create table if not exists public.ve_vault_history (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('mistake','report')),
  record_id text not null check (length(record_id) between 1 and 128),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 100000 and payload->>'id' = record_id),
  created_at timestamptz not null default now(),
  primary key (user_id, kind, record_id)
);
alter table public.ve_vault_history enable row level security;
revoke all on public.ve_vault_history from anon, authenticated;
grant select, insert on public.ve_vault_history to authenticated;
drop policy if exists ve_history_own_read on public.ve_vault_history;
create policy ve_history_own_read on public.ve_vault_history for select to authenticated using (auth.uid() = user_id);
drop policy if exists ve_history_own_insert on public.ve_vault_history;
create policy ve_history_own_insert on public.ve_vault_history for insert to authenticated with check (auth.uid() = user_id);
-- Administrator review in SQL editor: select created_at, record_id, payload from public.ve_vault_history where kind='report' order by created_at desc;
