create table uploads (
  id text primary key,
  owner_id text not null references users (id) on delete cascade,
  size integer not null check (size > 0 and size <= 50000000),
  received integer not null default 0 check (received >= 0),
  bytes bytea not null default ''::bytea,
  created_at timestamptz not null default now()
);
