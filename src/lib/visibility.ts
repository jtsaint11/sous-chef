/** Public recipes that can appear in feeds, search, discovery, and profiles. */
export function recipeIsPublic(alias = "r") {
  return `(
    coalesce(${alias}.visibility, 'public') = 'public'
    and coalesce(${alias}.hidden, false) = false
    and coalesce(${alias}.moderation_status, 'clear') = 'clear'
  )`;
}

/** Owner can always read their own recipe, including private imports. */
export function recipeReadable(alias: string, viewerParam: string) {
  return `(${recipeIsPublic(alias)} or ${alias}.author_id = ${viewerParam})`;
}

export function notHiddenFor(viewerParam: string, targetType: string, idExpr: string) {
  return `(
    ${viewerParam} = ''
    or not exists (
      select 1 from hidden_for h
      where h.user_id = ${viewerParam}
        and h.target_type = '${targetType}'
        and h.target_id = ${idExpr}
    )
  )`;
}

export function notHiddenAuthor(viewerParam: string, authorExpr: string) {
  return `(
    ${viewerParam} = ''
    or not exists (
      select 1 from hidden_for h
      where h.user_id = ${viewerParam}
        and h.target_type = 'user'
        and h.target_id = ${authorExpr}
    )
  )`;
}
