begin;

create table public.prostranstvo_workspaces (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null check (
    jsonb_typeof(data) = 'object'
    and (jsonb_typeof(data -> 'plans') = 'array') is true
    and (jsonb_typeof(data -> 'profileName') = 'string') is true
    and (jsonb_typeof(data -> 'customObjectTypes') = 'array') is true
  ),
  revision integer not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.prostranstvo_workspaces enable row level security;
revoke all on public.prostranstvo_workspaces from public, anon, authenticated;
grant select on public.prostranstvo_workspaces to authenticated;
grant insert (user_id, data), update (data) on public.prostranstvo_workspaces to authenticated;

create policy read_own_workspace on public.prostranstvo_workspaces
  for select to authenticated using ((select auth.uid()) = user_id);

create policy create_own_workspace on public.prostranstvo_workspaces
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy update_own_workspace on public.prostranstvo_workspaces
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create function public.prostranstvo_workspace_update() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.revision := old.revision + 1;
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function public.prostranstvo_workspace_update() from public, anon, authenticated;

create trigger set_workspace_revision
  before update on public.prostranstvo_workspaces
  for each row execute function public.prostranstvo_workspace_update();

commit;
