-- Run in your Supabase project's SQL Editor.
create table if not exists public.pink_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null check (jsonb_typeof(state) = 'object'),
  version bigint not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.pink_workspaces enable row level security;
revoke all on public.pink_workspaces from anon, authenticated;
grant select, insert, update on public.pink_workspaces to authenticated;
drop policy if exists "read own workspace" on public.pink_workspaces;
create policy "read own workspace" on public.pink_workspaces for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "insert own workspace" on public.pink_workspaces;
create policy "insert own workspace" on public.pink_workspaces for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "update own workspace" on public.pink_workspaces;
create policy "update own workspace" on public.pink_workspaces for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create or replace function public.pink_save_workspace(p_state jsonb, p_expected_version bigint)
returns bigint language plpgsql security invoker set search_path = public, pg_temp as $$
declare v bigint; u uuid := auth.uid();
begin
  if u is null then raise exception 'Authentication required'; end if;
  if jsonb_typeof(p_state) <> 'object' then raise exception 'Invalid workspace'; end if;
  if p_expected_version = 0 then
    insert into public.pink_workspaces(user_id,state,version)
    values(u,p_state,1) on conflict(user_id) do nothing returning version into v;
  else
    update public.pink_workspaces set state=p_state, version=version+1, updated_at=now()
    where user_id=u and version=p_expected_version returning version into v;
  end if;
  return v;
end;
$$;
revoke all on function public.pink_save_workspace(jsonb,bigint) from public, anon;
grant execute on function public.pink_save_workspace(jsonb,bigint) to authenticated;
