alter table recipes add column if not exists visibility text not null default 'public';
alter table recipes add column if not exists is_curated boolean not null default false;
alter table recipes add column if not exists curated_order integer;
alter table recipes add column if not exists source_url text not null default '';
alter table recipes add column if not exists source_creator_name text not null default '';
alter table recipes add column if not exists source_platform text not null default '';
alter table recipes add column if not exists imported boolean not null default false;
alter table recipes add column if not exists hidden boolean not null default false;
alter table recipes add column if not exists moderation_status text not null default 'clear';
alter table recipes alter column cover_url set default '';

alter table recipes drop constraint if exists recipes_visibility_check;
alter table recipes add constraint recipes_visibility_check check (visibility in ('public', 'private'));
alter table recipes drop constraint if exists recipes_moderation_status_check;
alter table recipes add constraint recipes_moderation_status_check check (moderation_status in ('clear', 'queued', 'removed'));

create index if not exists recipes_visibility_idx on recipes (visibility, created_at desc);
create index if not exists recipes_curated_idx on recipes (is_curated, curated_order);

alter table users add column if not exists is_admin boolean not null default false;
update users set is_admin = true where username = 'maya';

alter table reports add column if not exists status text not null default 'pending';
alter table reports drop constraint if exists reports_status_check;
alter table reports add constraint reports_status_check check (status in ('pending', 'reviewed', 'dismissed', 'actioned'));

create table if not exists hidden_for (
  user_id text not null references users (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'recipe', 'comment', 'user')),
  target_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, target_type, target_id)
);

create table if not exists cook_events (
  id text primary key,
  user_id text not null references users (id) on delete cascade,
  recipe_id text not null references recipes (id) on delete cascade,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  source text not null default 'cook_mode',
  step_index integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists cook_events_user_idx on cook_events (user_id, created_at desc);
create index if not exists cook_events_recipe_idx on cook_events (recipe_id, completed_at desc);
create index if not exists cook_events_week_idx on cook_events (completed_at);

create table if not exists creator_claims (
  id text primary key,
  recipe_id text references recipes (id) on delete set null,
  recipe_slug text not null default '',
  source_url text not null default '',
  claimant_name text not null,
  claimant_email text not null,
  kind text not null check (kind in ('claim', 'correct', 'remove')),
  details text not null default '',
  status text not null default 'pending' check (status in ('pending', 'reviewed', 'dismissed', 'actioned')),
  created_at timestamptz not null default now()
);

create index if not exists creator_claims_status_idx on creator_claims (status, created_at desc);

create table if not exists moderation_queue (
  id text primary key,
  target_type text not null check (target_type in ('recipe', 'comment', 'post')),
  target_id text not null,
  reason text not null,
  flags text not null default '',
  status text not null default 'pending' check (status in ('pending', 'reviewed', 'dismissed', 'actioned')),
  created_at timestamptz not null default now()
);

create index if not exists moderation_queue_status_idx on moderation_queue (status, created_at desc);

update recipes set is_curated = true, curated_order = 1 where slug = 'skillet-roast-chicken';
update recipes set is_curated = true, curated_order = 2 where slug = 'lemon-gulf-shrimp';
update recipes set is_curated = true, curated_order = 3 where slug = 'citrus-grove-salad';
update recipes set is_curated = true, curated_order = 4 where slug = 'bay-grain-bowl';
update recipes set is_curated = true, curated_order = 5 where slug = 'pistachio-raspberry-cake';
update recipes set is_curated = true, curated_order = 6 where slug = 'citrus-cream-salmon';
update recipes set is_curated = true, curated_order = 7 where slug = 'ybor-shrimp-gumbo';
update recipes set is_curated = true, curated_order = 8 where slug = 'coconut-lime-noodles';
