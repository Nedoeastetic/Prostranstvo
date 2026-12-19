create table if not exists app_workspaces (
  user_id text primary key references "user" (id) on delete cascade,
  data jsonb not null check (
    jsonb_typeof(data) = 'object'
    and (jsonb_typeof(data -> 'plans') = 'array') is true
    and (jsonb_typeof(data -> 'profileName') = 'string') is true
    and (jsonb_typeof(data -> 'customObjectTypes') = 'array') is true
  ),
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now()
);
