-- Persistent daily AI usage, isolated public-URL parse cache, and cook-count indexes.
-- Additive and idempotent: safe to apply more than once.

create table if not exists ai_usage_daily (
  user_id text not null references users (id) on delete cascade,
  usage_day date not null,
  kind text not null,
  used integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, usage_day, kind)
);

alter table ai_usage_daily drop constraint if exists ai_usage_daily_kind_check;
alter table ai_usage_daily add constraint ai_usage_daily_kind_check
  check (kind in ('link_import', 'photo_import', 'voice'));

alter table ai_usage_daily drop constraint if exists ai_usage_daily_used_check;
alter table ai_usage_daily add constraint ai_usage_daily_used_check
  check (used >= 0);

create index if not exists ai_usage_daily_day_idx on ai_usage_daily (usage_day, kind);

create table if not exists ai_parse_cache (
  normalized_url text primary key,
  payload jsonb not null,
  source text not null default 'local',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table ai_parse_cache drop constraint if exists ai_parse_cache_source_check;
alter table ai_parse_cache add constraint ai_parse_cache_source_check
  check (source in ('ai', 'local'));

create index if not exists cook_events_recipe_unique_idx
  on cook_events (recipe_id, user_id)
  where completed_at is not null;

create index if not exists weekly_plan_dinners_recipe_cooked_idx
  on weekly_plan_dinners (recipe_id, user_id)
  where cooked_at is not null;
