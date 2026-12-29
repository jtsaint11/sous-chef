import type { Querier } from "./db";

export async function seedLaunch(q: Querier) {
  await q(
    `insert into gallery (id, target_type, target_id, position, url, kind, alt)
     select id, target_type, target_id, position, url, kind, alt from (values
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
     on conflict (id) do nothing`,
  );
  await q(
    `insert into collections (id, user_id, name) values
      ('col_maya_week', 'user_maya', 'Weeknight Dinners'),
      ('col_maya_try', 'user_maya', 'Want to Try'),
      ('col_maya_date', 'user_maya', 'Date Night')
     on conflict (id) do nothing`,
  );
  await q(
    `insert into collection_items (collection_id, target_type, target_id, note) values
      ('col_maya_week', 'recipe', 'recipe_pepper', 'Kids ate the crispy edges first.'),
      ('col_maya_week', 'recipe', 'recipe_roast', ''),
      ('col_maya_week', 'post', 'post_marcus_pepper', ''),
      ('col_maya_try', 'recipe', 'recipe_gumbo', 'Stand at the roux. Do not rush it.'),
      ('col_maya_try', 'recipe', 'recipe_cake', ''),
      ('col_maya_try', 'post', 'post_sofia_cake', ''),
      ('col_maya_date', 'recipe', 'recipe_salmon', ''),
      ('col_maya_date', 'recipe', 'recipe_salad', 'Extra orange, less walnut.')
     on conflict do nothing`,
  );
  await q(
    `insert into bookmarks (user_id, target_type, target_id) values
      ('user_maya', 'recipe', 'recipe_pepper'),
      ('user_maya', 'recipe', 'recipe_roast'),
      ('user_maya', 'recipe', 'recipe_gumbo'),
      ('user_maya', 'recipe', 'recipe_cake'),
      ('user_maya', 'recipe', 'recipe_salmon'),
      ('user_maya', 'recipe', 'recipe_salad'),
      ('user_maya', 'post', 'post_sofia_cake'),
      ('user_maya', 'post', 'post_marcus_pepper')
     on conflict do nothing`,
  );
  await q(
    `insert into views (id, user_id, target_type, target_id, dwell_ms) values
      ('view_maya_shrimp', 'user_maya', 'recipe', 'recipe_shrimp', 4200),
      ('view_maya_salad', 'user_maya', 'recipe', 'recipe_salad', 6100),
      ('view_maya_noodles', 'user_maya', 'post', 'post_dre_noodles', 2800),
      ('view_maya_salmon', 'user_maya', 'post', 'post_linh_salmon', 5100)
     on conflict (id) do nothing`,
  );
  await q(`insert into conversations (id) values ('conv_maya_dre'), ('conv_maya_linh'), ('conv_maya_priya') on conflict (id) do nothing`);
  await q(
    `insert into conversation_members (conversation_id, user_id, last_read_at) values
      ('conv_maya_dre', 'user_maya', now()),
      ('conv_maya_dre', 'user_dre', now()),
      ('conv_maya_linh', 'user_maya', now() - interval '2 days'),
      ('conv_maya_linh', 'user_linh', now()),
      ('conv_maya_priya', 'user_maya', now()),
      ('conv_maya_priya', 'user_priya', now())
     on conflict do nothing`,
  );
  await q(
    `insert into messages (id, conversation_id, sender_id, body, share_type, share_id, created_at) values
      ('msg_dre_1', 'conv_maya_dre', 'user_dre', 'The orange turned into jam. I am not sorry.', null, null, now() - interval '5 hours'),
      ('msg_dre_2', 'conv_maya_dre', 'user_maya', 'We have to make this tonight.', 'post', 'post_dre_chicken', now() - interval '4 hours'),
      ('msg_dre_3', 'conv_maya_dre', 'user_dre', 'Sunday. I will bring the oranges.', null, null, now() - interval '3 hours'),
      ('msg_linh_1', 'conv_maya_linh', 'user_linh', 'The relish is the right move. Cream can wait.', null, null, now() - interval '1 day'),
      ('msg_linh_2', 'conv_maya_linh', 'user_maya', 'Saving the salmon for Friday.', 'post', 'post_linh_salmon', now() - interval '20 hours'),
      ('msg_linh_3', 'conv_maya_linh', 'user_linh', 'Leave the cucumber in big pieces.', null, null, now() - interval '6 hours'),
      ('msg_priya_1', 'conv_maya_priya', 'user_priya', 'Tuesday version, if you want the bowl without the egg.', 'recipe', 'recipe_bowl', now() - interval '8 hours'),
      ('msg_priya_2', 'conv_maya_priya', 'user_maya', 'The sweet potato version is the one.', null, null, now() - interval '7 hours')
     on conflict (id) do nothing`,
  );
  await q(
    `update conversations c set updated_at = coalesce((select max(created_at) from messages m where m.conversation_id = c.id), c.updated_at)
     where c.id in ('conv_maya_dre', 'conv_maya_linh', 'conv_maya_priya')`,
  );
  await q(
    `insert into step_clips (id, step_id, position, video_url, kind)
     select id, step_id, position, video_url, kind from (values
       ('clip_roast_s1', 'recipe_roast_s1', 1, '/images/roast-chicken.jpg', 'image'),
       ('clip_roast_s2', 'recipe_roast_s2', 1, '/media/roast-glide.mp4', 'video'),
       ('clip_roast_s4', 'recipe_roast_s4', 1, '/media/salmon-glide.mp4', 'video'),
       ('clip_roast_s4b', 'recipe_roast_s4', 2, '/images/pepper-chicken.jpg', 'image')
     ) as seed(id, step_id, position, video_url, kind)
     on conflict (id) do nothing`,
  );
}
