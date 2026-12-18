create table gallery (
  id text primary key,
  target_type text not null check (target_type in ('post', 'recipe')),
  target_id text not null,
  position integer not null check (position >= 1 and position <= 8),
  url text not null,
  kind text not null check (kind in ('image', 'video')),
  alt text not null default '',
  unique (target_type, target_id, position)
);

create index gallery_target_idx on gallery (target_type, target_id, position);

create table views (
  id text primary key,
  user_id text not null references users (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'recipe')),
  target_id text not null,
  dwell_ms integer not null default 0 check (dwell_ms >= 0 and dwell_ms <= 120000),
  created_at timestamptz not null default now()
);

create index views_user_idx on views (user_id, created_at desc);
create index views_target_idx on views (target_type, target_id, created_at desc);

create table collections (
  id text primary key,
  user_id text not null references users (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table collection_items (
  collection_id text not null references collections (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'recipe')),
  target_id text not null,
  note text not null default '',
  created_at timestamptz not null default now(),
  primary key (collection_id, target_type, target_id)
);

create table conversations (
  id text primary key,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table conversation_members (
  conversation_id text not null references conversations (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  last_read_at timestamptz,
  primary key (conversation_id, user_id)
);

create index conversation_members_user_idx on conversation_members (user_id);

create table messages (
  id text primary key,
  conversation_id text not null references conversations (id) on delete cascade,
  sender_id text not null references users (id) on delete cascade,
  body text not null default '',
  share_type text check (share_type is null or share_type in ('post', 'recipe')),
  share_id text,
  created_at timestamptz not null default now(),
  check (char_length(body) > 0 or share_id is not null)
);

create index messages_thread_idx on messages (conversation_id, created_at);

update challenges
set title = 'Citrus Week',
    ingredient = 'Citrus',
    description = 'This week the ingredient is citrus. Cook it, photograph it, and let the kitchen vote.'
where id = 'challenge_citrus';

update users set bio = 'Wood fire, citrus, and the windows open. Recipes written so someone else can cook them on a Tuesday.' where id = 'user_maya';
update users set bio = 'Weekend cast-iron cook. If it fits in a skillet, it is going in the skillet.' where id = 'user_dre';
update users set bio = 'Herbs, heat, and a clean sear. Weeknight noodles and careful fish.' where id = 'user_linh';
update users set bio = 'Family recipes written down so they stop living only in my head.' where id = 'user_sofia';
update users set bio = 'Pastry. Pistachio, raspberry, olive oil, and any orange that is sweet enough.' where id = 'user_camille';
update users set bio = 'Seafood. Citrus cream, cold shrimp, and a relish that uses the whole fruit.' where id = 'user_elena';

update comments
set body = 'This is the one I send people when they ask what Sunday tastes like at home.'
where id = 'comment_12';

insert into gallery (id, target_type, target_id, position, url, kind, alt)
select id, target_type, target_id, position, url, kind, alt
from (
  values
    ('gal_dre_1', 'post', 'post_dre_chicken', 1, '/images/roast-chicken.jpg', 'image', 'Roast chicken with jammy orange'),
    ('gal_dre_2', 'post', 'post_dre_chicken', 2, '/images/pepper-chicken.jpg', 'image', 'Pepper chicken in the same pan'),
    ('gal_dre_3', 'post', 'post_dre_chicken', 3, '/media/roast-glide.mp4', 'video', 'A slow pass over the roast chicken'),
    ('gal_dre_4', 'post', 'post_dre_chicken', 4, '/images/citrus-hero.jpg', 'image', 'Citrus for the pan'),
    ('gal_bowl_1', 'post', 'post_priya_bowl', 1, '/images/harvest-bowl.jpg', 'image', 'Vegetable bowl'),
    ('gal_bowl_2', 'post', 'post_priya_bowl', 2, '/images/grain-bowl.jpg', 'image', 'Grain bowl'),
    ('gal_bowl_3', 'post', 'post_priya_bowl', 3, '/images/citrus-salad.jpg', 'image', 'Citrus on the side'),
    ('gal_salmon_1', 'post', 'post_linh_salmon', 1, '/images/plated-salmon.jpg', 'image', 'Plated salmon'),
    ('gal_salmon_2', 'post', 'post_linh_salmon', 2, '/media/salmon-glide.mp4', 'video', 'A slow pass over the salmon'),
    ('gal_salmon_3', 'post', 'post_linh_salmon', 3, '/images/citrus-salmon.jpg', 'image', 'Citrus salmon'),
    ('gal_cake_1', 'post', 'post_sofia_cake', 1, '/images/raspberry-cake.jpg', 'image', 'Raspberry cake'),
    ('gal_cake_2', 'post', 'post_sofia_cake', 2, '/images/citrus-salad.jpg', 'image', 'Citrus beside the cake'),
    ('gal_roast_1', 'recipe', 'recipe_roast', 1, '/images/roast-chicken.jpg', 'image', 'Skillet roast chicken'),
    ('gal_roast_2', 'recipe', 'recipe_roast', 2, '/images/pepper-chicken.jpg', 'image', 'The weeknight remix'),
    ('gal_shrimp_1', 'recipe', 'recipe_shrimp', 1, '/images/gulf-shrimp.jpg', 'image', 'Lemon shrimp'),
    ('gal_shrimp_2', 'recipe', 'recipe_shrimp', 2, '/images/shrimp-rice.jpg', 'image', 'Shrimp rice'),
    ('gal_shrimp_3', 'recipe', 'recipe_shrimp', 3, '/images/shrimp-noodles.jpg', 'image', 'Shrimp noodles')
) as seed(id, target_type, target_id, position, url, kind, alt)
where (
  (seed.target_type = 'post' and exists (select 1 from posts p where p.id = seed.target_id))
  or (seed.target_type = 'recipe' and exists (select 1 from recipes r where r.id = seed.target_id))
)
on conflict (id) do nothing;

insert into collections (id, user_id, name, created_at)
select id, user_id, name, now()
from (
  values
    ('col_maya_week', 'user_maya', 'Weeknight Dinners'),
    ('col_maya_try', 'user_maya', 'Want to Try'),
    ('col_maya_date', 'user_maya', 'Date Night')
) as seed(id, user_id, name)
where exists (select 1 from users u where u.id = seed.user_id)
on conflict (id) do nothing;

insert into collection_items (collection_id, target_type, target_id, note)
select collection_id, target_type, target_id, note
from (
  values
    ('col_maya_week', 'recipe', 'recipe_pepper', 'Kids ate the crispy edges first.'),
    ('col_maya_week', 'recipe', 'recipe_roast', ''),
    ('col_maya_week', 'post', 'post_marcus_pepper', ''),
    ('col_maya_try', 'recipe', 'recipe_gumbo', 'Stand at the roux. Do not rush it.'),
    ('col_maya_try', 'recipe', 'recipe_cake', ''),
    ('col_maya_try', 'post', 'post_sofia_cake', ''),
    ('col_maya_date', 'recipe', 'recipe_salmon', ''),
    ('col_maya_date', 'recipe', 'recipe_salad', 'Extra orange, less walnut.')
) as seed(collection_id, target_type, target_id, note)
where exists (select 1 from collections c where c.id = seed.collection_id)
on conflict do nothing;

insert into bookmarks (user_id, target_type, target_id)
select user_id, target_type, target_id
from (
  values
    ('user_maya', 'recipe', 'recipe_pepper'),
    ('user_maya', 'recipe', 'recipe_roast'),
    ('user_maya', 'recipe', 'recipe_gumbo'),
    ('user_maya', 'recipe', 'recipe_cake'),
    ('user_maya', 'recipe', 'recipe_salmon'),
    ('user_maya', 'recipe', 'recipe_salad'),
    ('user_maya', 'post', 'post_sofia_cake'),
    ('user_maya', 'post', 'post_marcus_pepper')
) as seed(user_id, target_type, target_id)
where exists (select 1 from users u where u.id = seed.user_id)
on conflict do nothing;

insert into views (id, user_id, target_type, target_id, dwell_ms, created_at)
select id, user_id, target_type, target_id, dwell_ms, now() - interval '2 hours'
from (
  values
    ('view_maya_shrimp', 'user_maya', 'recipe', 'recipe_shrimp', 4200),
    ('view_maya_salad', 'user_maya', 'recipe', 'recipe_salad', 6100),
    ('view_maya_noodles', 'user_maya', 'post', 'post_dre_noodles', 2800),
    ('view_maya_salmon', 'user_maya', 'post', 'post_linh_salmon', 5100)
) as seed(id, user_id, target_type, target_id, dwell_ms)
where exists (select 1 from users u where u.id = seed.user_id)
on conflict (id) do nothing;

insert into conversations (id)
select id from (values ('conv_maya_dre'), ('conv_maya_linh'), ('conv_maya_priya')) as seed(id)
where exists (select 1 from users u where u.id = 'user_maya')
on conflict (id) do nothing;

insert into conversation_members (conversation_id, user_id, last_read_at)
select conversation_id, user_id, last_read_at
from (
  values
    ('conv_maya_dre', 'user_maya', now()),
    ('conv_maya_dre', 'user_dre', now()),
    ('conv_maya_linh', 'user_maya', now() - interval '2 days'),
    ('conv_maya_linh', 'user_linh', now()),
    ('conv_maya_priya', 'user_maya', now()),
    ('conv_maya_priya', 'user_priya', now())
) as seed(conversation_id, user_id, last_read_at)
where exists (select 1 from conversations c where c.id = seed.conversation_id)
  and exists (select 1 from users u where u.id = seed.user_id)
on conflict do nothing;

insert into messages (id, conversation_id, sender_id, body, share_type, share_id, created_at)
select id, conversation_id, sender_id, body, share_type, share_id, created_at
from (
  values
    ('msg_dre_1', 'conv_maya_dre', 'user_dre', 'The orange turned into jam. I am not sorry.', null, null, now() - interval '5 hours'),
    ('msg_dre_2', 'conv_maya_dre', 'user_maya', 'We have to make this tonight.', 'post', 'post_dre_chicken', now() - interval '4 hours'),
    ('msg_dre_3', 'conv_maya_dre', 'user_dre', 'Sunday. I will bring the oranges.', null, null, now() - interval '3 hours'),
    ('msg_linh_1', 'conv_maya_linh', 'user_linh', 'The relish is the right move. Cream can wait.', null, null, now() - interval '1 day'),
    ('msg_linh_2', 'conv_maya_linh', 'user_maya', 'Saving the salmon for Friday.', 'post', 'post_linh_salmon', now() - interval '20 hours'),
    ('msg_linh_3', 'conv_maya_linh', 'user_linh', 'Leave the cucumber in big pieces.', null, null, now() - interval '6 hours'),
    ('msg_priya_1', 'conv_maya_priya', 'user_priya', 'Tuesday version, if you want the bowl without the egg.', 'recipe', 'recipe_bowl', now() - interval '8 hours'),
    ('msg_priya_2', 'conv_maya_priya', 'user_maya', 'The sweet potato version is the one.', null, null, now() - interval '7 hours')
) as seed(id, conversation_id, sender_id, body, share_type, share_id, created_at)
where exists (select 1 from conversations c where c.id = seed.conversation_id)
on conflict (id) do nothing;

update conversations c
set updated_at = coalesce((select max(created_at) from messages m where m.conversation_id = c.id), c.updated_at)
where c.id in ('conv_maya_dre', 'conv_maya_linh', 'conv_maya_priya');

update recipes set title = 'Sunday Shrimp Gumbo',
  description = 'Okra, a dark roux, smoked sausage, and shrimp. This is my grandmother''s pot, written down so it stops changing every time I tell it.'
where id = 'recipe_gumbo';
update recipes set title = 'Lemon Shrimp',
  description = 'Shell-on shrimp, salt, lemon, and a slick of garlic butter. Weeknights are this: a hot pan, four minutes, and a platter.'
where id = 'recipe_shrimp';
update recipes set description = 'A whole bird, an orange, and a skillet hot enough to blister the skin. Citrus in the pan, thyme in the cavity, and a rest that is not optional.'
where id = 'recipe_roast';
update recipes set description = 'Rice noodles in a coconut broth with lime, chicken, and a pile of crunch. Mild enough to share and bright enough to remember.'
where id = 'recipe_noodles';
update recipes set description = 'Orange juice cooked down into a cream sauce, salmon nestled in until it flakes, lemon and herbs on top. A skillet that still feels like service.'
where id = 'recipe_salmon';
update recipes set description = 'A pistachio sponge, raspberries, and cream. The cake for a week that wants something sweet that is not another orange. The fruit stays bright if you don''t overbake.'
where id = 'recipe_cake';
update recipes set description = 'Oranges, bitter greens, walnut, olive, and a vinaigrette made from the juice you just squeezed. Built for Citrus Week.'
where id = 'recipe_salad';
update recipes set title = 'Sunday Penne' where id = 'recipe_penne';
update recipe_tags set tag = 'sunday' where recipe_id = 'recipe_gumbo' and tag = 'ybor'
  and not exists (select 1 from recipe_tags t where t.recipe_id = 'recipe_gumbo' and t.tag = 'sunday');
delete from recipe_tags where recipe_id = 'recipe_gumbo' and tag = 'ybor';
update ingredients set name = 'shrimp' where lower(name) = 'gulf shrimp';
update ingredients set name = 'shell-on shrimp' where lower(name) = 'shell-on gulf shrimp';
update comments set body = 'Took this outside. Extra orange, as instructed by the photo.' where id = 'comment_15';
update comments set body = 'This is the one I send people when they ask what Sunday tastes like at home.' where id = 'comment_12';
update notifications set message = 'Elena Varga cooked your Lemon Shrimp.' where id = 'note_9';
update posts set notes = 'Cranked the last ten minutes. The oven runs cool, so the skin went darker than the recipe says. The orange in the pan turned into jam.'
where id = 'post_dre_chicken';
update recipes set title = 'Harvest Grain Bowl' where id = 'recipe_bowl';
update notifications set message = 'Marcus Hale commented on your Harvest Grain Bowl.' where id = 'note_12';
