create table if not exists public.life_os_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null,
  revision bigint not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.life_os_states enable row level security;
revoke all on public.life_os_states from anon;
grant select, insert, update on public.life_os_states to authenticated;

create policy "own state read" on public.life_os_states
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "own state insert" on public.life_os_states
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own state update" on public.life_os_states
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.save_life_os_state(expected_revision bigint, next_state jsonb)
returns bigint language plpgsql security invoker set search_path = public as $$
declare current_revision bigint;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if jsonb_typeof(next_state) <> 'object' or next_state->>'version' <> '1' then
    raise exception 'invalid state';
  end if;
  insert into public.life_os_states (user_id,state,revision)
  values (auth.uid(),next_state,1)
  on conflict (user_id) do update
  set state=excluded.state, revision=life_os_states.revision+1, updated_at=now()
  where life_os_states.revision=expected_revision
  returning revision into current_revision;
  if current_revision is null then raise exception 'revision conflict'; end if;
  return current_revision;
end $$;

revoke all on function public.save_life_os_state(bigint,jsonb) from public, anon;
grant execute on function public.save_life_os_state(bigint,jsonb) to authenticated;
