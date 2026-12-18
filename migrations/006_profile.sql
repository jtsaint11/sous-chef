alter table users add column avatar_url text not null default '';

create table avatars (
  user_id text primary key references users (id) on delete cascade,
  mime text not null,
  bytes bytea not null,
  updated_at timestamptz not null default now()
);
