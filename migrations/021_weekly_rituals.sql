create table if not exists cook_reminder_prefs (
  user_id text primary key references users (id) on delete cascade,
  enabled boolean not null default false,
  reminder_time text not null default '17:00',
  timezone text not null default 'America/New_York',
  updated_at timestamptz not null default now()
);

alter table cook_reminder_prefs drop constraint if exists cook_reminder_prefs_time_check;
alter table cook_reminder_prefs add constraint cook_reminder_prefs_time_check
  check (reminder_time ~ '^[0-2][0-9]:[0-5][0-9]$');

create table if not exists weekly_plans (
  id text primary key,
  user_id text not null references users (id) on delete cascade,
  week_start date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, week_start)
);

create index if not exists weekly_plans_user_idx on weekly_plans (user_id, week_start desc);

create table if not exists weekly_plan_dinners (
  id text primary key,
  plan_id text not null references weekly_plans (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  recipe_id text not null references recipes (id) on delete cascade,
  slot integer not null check (slot between 1 and 3),
  weekday text check (weekday is null or weekday in ('sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat')),
  servings integer check (servings is null or (servings between 1 and 50)),
  cooked_at timestamptz,
  cook_event_id text references cook_events (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (plan_id, slot)
);

create index if not exists weekly_plan_dinners_user_idx on weekly_plan_dinners (user_id, cooked_at);
create index if not exists weekly_plan_dinners_recipe_idx on weekly_plan_dinners (recipe_id);
create unique index if not exists weekly_plan_dinners_weekday_idx
  on weekly_plan_dinners (plan_id, weekday)
  where weekday is not null;
