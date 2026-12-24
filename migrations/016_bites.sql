create table bites (
  id text primary key,
  author_id text not null references users (id) on delete cascade,
  media_url text not null,
  kind text not null check (kind in ('image', 'video')),
  poster_url text,
  caption text not null default '',
  recipe_slug text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index bites_active_idx on bites (expires_at, created_at desc);
create index bites_author_idx on bites (author_id, created_at);

create table bite_views (
  viewer_id text not null references users (id) on delete cascade,
  bite_id text not null references bites (id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (viewer_id, bite_id)
);

insert into bites (id, author_id, media_url, kind, poster_url, caption, recipe_slug, created_at, expires_at)
select
  'bite_seed_' || r.slug,
  r.author_id,
  r.cover_url,
  'image',
  null,
  left(r.title, 80),
  r.slug,
  now(),
  now() + interval '24 hours'
from recipes r
where r.slug in (
  'skillet-roast-chicken',
  'bay-grain-bowl',
  'lemon-gulf-shrimp',
  'citrus-grove-salad',
  'pistachio-raspberry-cake'
)
  and r.cover_url <> ''
on conflict (id) do nothing;
