/** Unique cooks from Cook Mode completions and weekly cooked-it marks. Never returns identities. */
export function uniqueCookCountSql(recipeIdExpr: string) {
  return `(
    select count(*)::int from (
      select e.user_id
      from cook_events e
      where e.recipe_id = ${recipeIdExpr} and e.completed_at is not null
      union
      select d.user_id
      from weekly_plan_dinners d
      where d.recipe_id = ${recipeIdExpr} and d.cooked_at is not null
    ) cooks
  )`;
}

export function cookedThisLabel(count: number) {
  const n = Math.max(0, Math.round(count));
  if (n === 1) return "1 person cooked this";
  return `${n} people cooked this`;
}
