-- Flexible weekly meal planner: unlimited meals of any type, including custom entries.
-- Existing This Week dinner rows keep recipe, day, servings, and cooked state.

alter table weekly_plan_dinners drop constraint if exists weekly_plan_dinners_slot_check;
alter table weekly_plan_dinners drop constraint if exists weekly_plan_dinners_plan_id_slot_key;
drop index if exists weekly_plan_dinners_weekday_idx;

alter table weekly_plan_dinners alter column recipe_id drop not null;

alter table weekly_plan_dinners add column if not exists meal_type text not null default 'dinner';
alter table weekly_plan_dinners add column if not exists custom_meal_type text not null default '';
alter table weekly_plan_dinners add column if not exists custom_title text not null default '';
alter table weekly_plan_dinners add column if not exists note text not null default '';

update weekly_plan_dinners
set meal_type = 'dinner'
where meal_type is null or btrim(meal_type) = '';

alter table weekly_plan_dinners drop constraint if exists weekly_plan_dinners_meal_type_check;
alter table weekly_plan_dinners add constraint weekly_plan_dinners_meal_type_check
  check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack', 'prep', 'custom'));

alter table weekly_plan_dinners drop constraint if exists weekly_plan_dinners_source_check;
alter table weekly_plan_dinners add constraint weekly_plan_dinners_source_check
  check (recipe_id is not null or length(btrim(custom_title)) > 0);

create index if not exists weekly_plan_dinners_plan_slot_idx
  on weekly_plan_dinners (plan_id, slot, created_at);
