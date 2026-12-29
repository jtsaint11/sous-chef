create table if not exists grocery_items (
  id text primary key,
  user_id text not null references users (id) on delete cascade,
  ingredient_name text not null,
  normalized_name text not null,
  quantity text not null default '',
  unit text not null default '',
  aisle text not null default 'Other',
  checked boolean not null default false,
  source_recipe_ids jsonb not null default '[]'::jsonb,
  source_recipe_titles jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists grocery_items_user_idx on grocery_items (user_id, checked, aisle, created_at);
create index if not exists grocery_items_merge_idx on grocery_items (user_id, normalized_name);
