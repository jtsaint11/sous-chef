create table users (
  id text primary key,
  email text not null unique,
  username text not null unique,
  password_hash text not null,
  display_name text not null,
  bio text not null default '',
  role text not null check (role in ('home_cook', 'chef')),
  neighborhood text not null default '',
  hue integer not null default 18 check (hue >= 0 and hue < 360),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table media (
  id text primary key,
  owner_id text not null references users (id) on delete cascade,
  mime text not null,
  bytes bytea not null,
  created_at timestamptz not null default now()
);

create table sessions (
  token text primary key,
  user_id text not null references users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table follows (
  follower_id text not null references users (id) on delete cascade,
  following_id text not null references users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create table recipes (
  id text primary key,
  author_id text not null references users (id) on delete cascade,
  slug text not null unique,
  title text not null,
  description text not null default '',
  cover_url text not null,
  image_alt text not null,
  prep_minutes integer not null default 0 check (prep_minutes >= 0 and prep_minutes <= 1440),
  cook_minutes integer not null default 0 check (cook_minutes >= 0 and cook_minutes <= 1440),
  servings integer not null default 4 check (servings >= 1 and servings <= 50),
  forked_from_id text,
  root_id text,
  created_at timestamptz not null default now()
);

create table ingredients (
  id text primary key,
  recipe_id text not null references recipes (id) on delete cascade,
  position integer not null,
  amount text not null default '',
  unit text not null default '',
  name text not null,
  note text not null default ''
);

create table steps (
  id text primary key,
  recipe_id text not null references recipes (id) on delete cascade,
  position integer not null,
  body text not null,
  timer_seconds integer check (timer_seconds is null or (timer_seconds >= 0 and timer_seconds <= 86400))
);

create table recipe_tags (
  recipe_id text not null references recipes (id) on delete cascade,
  tag text not null,
  primary key (recipe_id, tag)
);

create table posts (
  id text primary key,
  author_id text not null references users (id) on delete cascade,
  recipe_id text references recipes (id) on delete set null,
  photo_url text not null,
  image_alt text not null,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table comments (
  id text primary key,
  author_id text not null references users (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'recipe')),
  target_id text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table likes (
  user_id text not null references users (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'recipe')),
  target_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, target_type, target_id)
);

create table notifications (
  id text primary key,
  user_id text not null references users (id) on delete cascade,
  actor_id text references users (id) on delete set null,
  kind text not null check (kind in ('follow', 'like', 'comment', 'cooked', 'remix')),
  href text not null,
  message text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table challenges (
  id text primary key,
  title text not null,
  ingredient text not null,
  description text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  is_current boolean not null default false
);

create table challenge_entries (
  id text primary key,
  challenge_id text not null references challenges (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  recipe_id text references recipes (id) on delete cascade,
  post_id text references posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (
    (recipe_id is not null and post_id is null)
    or (recipe_id is null and post_id is not null)
  )
);

create unique index challenge_recipe_uq on challenge_entries (challenge_id, recipe_id) where recipe_id is not null;
create unique index challenge_post_uq on challenge_entries (challenge_id, post_id) where post_id is not null;

create table challenge_votes (
  entry_id text not null references challenge_entries (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (entry_id, user_id)
);

create table reports (
  id text primary key,
  reporter_id text not null references users (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'recipe', 'comment')),
  target_id text not null,
  reason text not null,
  details text not null default '',
  created_at timestamptz not null default now()
);

create unique index reports_once on reports (reporter_id, target_type, target_id);

create table blocks (
  blocker_id text not null references users (id) on delete cascade,
  blocked_id text not null references users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table recipes
  add constraint recipes_forked_from_fk foreign key (forked_from_id) references recipes (id) on delete set null;
alter table recipes
  add constraint recipes_root_fk foreign key (root_id) references recipes (id) on delete set null;

create index follows_following_idx on follows (following_id);
create index posts_author_idx on posts (author_id, created_at desc);
create index posts_recipe_idx on posts (recipe_id);
create index recipes_author_idx on recipes (author_id, created_at desc);
create index recipes_root_idx on recipes (root_id);
create index comments_target_idx on comments (target_type, target_id, created_at);
create index likes_target_idx on likes (target_type, target_id);
create index notifications_user_idx on notifications (user_id, created_at desc);
create index sessions_user_idx on sessions (user_id);
create index media_owner_idx on media (owner_id);
