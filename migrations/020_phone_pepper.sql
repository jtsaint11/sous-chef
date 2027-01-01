create table if not exists app_keys (
  name text primary key,
  value text not null,
  created_at timestamptz not null default now()
);
