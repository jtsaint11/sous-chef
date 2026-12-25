alter table users add column if not exists cover_url text;

create table if not exists covers (
  user_id text primary key references users (id) on delete cascade,
  mime text not null,
  bytes bytea not null,
  updated_at timestamptz not null default now()
);
