alter table users add column if not exists phone_hash text;
alter table users add column if not exists onboarding_completed boolean not null default true;
create index if not exists users_phone_hash_idx on users (phone_hash);
