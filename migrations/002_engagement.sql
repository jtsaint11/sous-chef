create table login_attempts (
  email text primary key,
  failures integer not null default 0 check (failures >= 0 and failures <= 20),
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

create table reactions (
  user_id text not null references users (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'recipe')),
  target_id text not null,
  emoji text not null check (emoji in ('fire', 'need', 'kiss')),
  created_at timestamptz not null default now(),
  primary key (user_id, target_type, target_id, emoji)
);

create table bookmarks (
  user_id text not null references users (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'recipe')),
  target_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, target_type, target_id)
);

create table story_seen (
  viewer_id text not null references users (id) on delete cascade,
  author_id text not null references users (id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (viewer_id, author_id)
);

create table xp_events (
  id text primary key,
  user_id text not null references users (id) on delete cascade,
  kind text not null,
  points integer not null check (points > 0 and points <= 100),
  dedupe_key text not null,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);

create index xp_events_user_idx on xp_events (user_id, created_at desc);

create table recipe_tweaks (
  recipe_id text not null references recipes (id) on delete cascade,
  position integer not null,
  label text not null,
  primary key (recipe_id, position)
);

insert into recipe_tweaks (recipe_id, position, label)
select recipe_id, position, label
from (
  values
    ('recipe_pepper', 1, '+ Calabrian chili'),
    ('recipe_pepper', 2, '⚡ 15m faster'),
    ('recipe_bowl', 1, '↻ Grain bowl format'),
    ('recipe_bowl', 2, '+ Tofu, not chicken')
) as seed(recipe_id, position, label)
where exists (select 1 from recipes r where r.id = seed.recipe_id)
on conflict do nothing;

insert into xp_events (id, user_id, kind, points, dedupe_key, created_at)
select id, user_id, kind, points, dedupe_key, created_at
from (
  values
    ('xp_maya_0', 'user_maya', 'plate', 25, 'seed:maya:0', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York')),
    ('xp_maya_1', 'user_maya', 'plate', 25, 'seed:maya:1', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '1 day'),
    ('xp_maya_2', 'user_maya', 'plate', 25, 'seed:maya:2', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '2 day'),
    ('xp_maya_3', 'user_maya', 'plate', 25, 'seed:maya:3', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '3 day'),
    ('xp_maya_4', 'user_maya', 'plate', 25, 'seed:maya:4', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '4 day'),
    ('xp_marcus_0', 'user_marcus', 'remix', 40, 'seed:marcus:0', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York')),
    ('xp_marcus_1', 'user_marcus', 'plate', 25, 'seed:marcus:1', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '1 day'),
    ('xp_marcus_2', 'user_marcus', 'plate', 25, 'seed:marcus:2', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '2 day'),
    ('xp_dre_0', 'user_dre', 'night', 25, 'seed:dre:0', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '1 day' + interval '22 hours 30 minutes'),
    ('xp_dre_1', 'user_dre', 'plate', 25, 'seed:dre:1', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '2 day'),
    ('xp_linh_0', 'user_linh', 'night', 25, 'seed:linh:0', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '1 day' + interval '22 hours'),
    ('xp_linh_1', 'user_linh', 'plate', 25, 'seed:linh:1', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York')),
    ('xp_elena_0', 'user_elena', 'plate', 25, 'seed:elena:0', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York')),
    ('xp_elena_1', 'user_elena', 'plate', 25, 'seed:elena:1', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '1 day'),
    ('xp_camille_0', 'user_camille', 'plate', 25, 'seed:camille:0', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York')),
    ('xp_priya_0', 'user_priya', 'remix', 40, 'seed:priya:0', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York')),
    ('xp_sofia_0', 'user_sofia', 'plate', 25, 'seed:sofia:0', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '1 day')
) as seed(id, user_id, kind, points, dedupe_key, created_at)
where exists (select 1 from users u where u.id = seed.user_id)
on conflict (user_id, dedupe_key) do nothing;

insert into reactions (user_id, target_type, target_id, emoji)
select user_id, target_type, target_id, emoji
from (
  values
    ('user_maya', 'post', 'post_dre_chicken', 'fire'),
    ('user_linh', 'post', 'post_dre_chicken', 'kiss'),
    ('user_sofia', 'recipe', 'recipe_roast', 'need'),
    ('user_marcus', 'recipe', 'recipe_roast', 'fire'),
    ('user_dre', 'post', 'post_priya_bowl', 'need'),
    ('user_elena', 'recipe', 'recipe_salad', 'fire')
) as seed(user_id, target_type, target_id, emoji)
where exists (select 1 from users u where u.id = seed.user_id)
on conflict do nothing;
