-- STAGING ONLY. Apply with matching session-handoff-development client.
-- Existing sessions must reload and claim before protected operations.
-- Never delete quiz/exam rows when replacing a login.
begin;
create schema ve_session_private;
revoke all on schema ve_session_private from public, anon, authenticated;
grant usage on schema ve_session_private to authenticated;
create table ve_session_private.active_login (
 user_id uuid primary key references auth.users(id) on delete cascade,
 session_id uuid not null,
 issued_at timestamptz not null
);
alter table ve_session_private.active_login enable row level security;
revoke all on ve_session_private.active_login from public, anon, authenticated;

-- Persistent pointer prevents an older token becoming active again after the newer logout.
create function ve_session_private.claim() returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); s uuid:=nullif(auth.jwt()->>'session_id','')::uuid;
 issued timestamptz; newest uuid; prev ve_session_private.active_login%rowtype;
begin
 if u is null or s is null then raise exception 'VE_SESSION_REPLACED' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('ve_active_session:'||u::text,0));
 select created_at into issued from auth.sessions where id=s and user_id=u;
 select id into newest from auth.sessions where user_id=u order by created_at desc,id desc limit 1;
 if issued is null or newest is distinct from s then raise exception 'VE_SESSION_REPLACED' using errcode='42501'; end if;
 select * into prev from ve_session_private.active_login where user_id=u;
 if found and (prev.issued_at,prev.session_id)>(issued,s) then raise exception 'VE_SESSION_REPLACED' using errcode='42501'; end if;
 insert into ve_session_private.active_login(user_id,session_id,issued_at) values(u,s,issued)
 on conflict(user_id) do update set session_id=excluded.session_id,issued_at=excluded.issued_at;
 return s;
end $$;
create function ve_session_private.is_active() returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(
 select 1 from ve_session_private.active_login a
 join auth.sessions s on s.id=a.session_id and s.user_id=a.user_id
 where a.user_id=auth.uid() and a.session_id=nullif(auth.jwt()->>'session_id','')::uuid
 );
$$;
create function ve_session_private.require_active() returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'VE_SESSION_REPLACED' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('ve_active_session:'||auth.uid()::text,0));
 if not ve_session_private.is_active() then raise exception 'VE_SESSION_REPLACED' using errcode='42501'; end if;
end $$;
revoke all on function ve_session_private.claim(),ve_session_private.is_active(),ve_session_private.require_active() from public,anon,authenticated;
grant execute on function ve_session_private.claim(),ve_session_private.is_active(),ve_session_private.require_active() to authenticated;
create function public.ve_session_claim() returns uuid language sql security invoker set search_path='' as $$select ve_session_private.claim()$$;
create function public.ve_session_check() returns boolean language sql security invoker set search_path='' as $$select ve_session_private.is_active()$$;
revoke all on function public.ve_session_claim(),public.ve_session_check() from public,anon,authenticated;
grant execute on function public.ve_session_claim(),public.ve_session_check() to authenticated;
-- Existing account-ownership policies still apply. No replacement of them.
create policy ve_profile_active_login on public.user_profiles as restrictive for all to authenticated
 using ((select ve_session_private.is_active())) with check ((select ve_session_private.is_active()));
create policy ve_history_active_login on public.ve_vault_history as restrictive for all to authenticated
 using ((select ve_session_private.is_active())) with check ((select ve_session_private.is_active()));
-- Serialize accepted profile writes with handoff and reject outdated sessions.
create function ve_session_private.guard_write() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is not null then perform ve_session_private.require_active(); end if;
 return new;
end $$;
revoke all on function ve_session_private.guard_write() from public,anon,authenticated;
create trigger ve_profile_session_write before insert or update on public.user_profiles
 for each row execute function ve_session_private.guard_write();
create trigger ve_history_session_write before insert or update on public.ve_vault_history
 for each row execute function ve_session_private.guard_write();
-- Patch the existing protected Mock Exam RPC without replacing its grading,
-- deadline, attempt restrictions, question snapshot or answer storage logic.
-- Abort if the live definition has changed from the inspected anchor.
do $$
declare d text; marker text:=E'begin\nif uid is null or not exists('; patched text;
begin
 select pg_catalog.pg_get_functiondef('public.ve_board_pilot(text,uuid,jsonb)'::regprocedure) into d;
 if d is null or strpos(d,marker)=0 or strpos(d,'ve_session_private.require_active()')>0 then
   raise exception 'Unexpected Mock Exam RPC definition; review before applying session handoff';
 end if;
 patched:=replace(d,marker,E'begin\nperform ve_session_private.require_active();\nif uid is null or not exists(');
 execute patched;
end $$;
commit;
