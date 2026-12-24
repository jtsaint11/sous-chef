import { prepareDb } from "./auth";
import { sql } from "./db";
import { asNum } from "./format";
import { getSuggested } from "./data";

export type SearchRecipe = {
  kind: "recipe" | "post";
  id: string;
  slug: string | null;
  title: string;
  image: string;
  video: boolean;
  author: string;
  username: string;
  minutes: number;
  tags: string[];
  notes: string;
};

export type SearchPerson = {
  username: string;
  displayName: string;
  firstName: string;
  lastName: string;
  bio: string;
  avatarUrl: string;
  hue: number;
  recipeCount: number;
  followerCount: number;
  following: boolean;
  isSelf: boolean;
};

export type SearchResult = {
  query: string;
  recipes: SearchRecipe[];
  people: SearchPerson[];
  suggestions: string[];
  suggestedPeople: SearchPerson[];
};

const SUGGESTIONS = ["citrus", "weeknight", "shrimp", "chicken", "salad", "pasta"];

export async function searchKitchen(raw: string, viewerId: string, scope: "all" | "recipes" | "people" = "all"): Promise<SearchResult> {
  await prepareDb();
  const query = raw.trim().slice(0, 80);
  const viewer = viewerId || "";
  if (!query) {
    const suggested = await getSuggested(viewer);
    const suggestedPeople = await peopleByUsernames(
      suggested.map((person) => person.username),
      viewer,
    );
    return { query, recipes: [], people: [], suggestions: SUGGESTIONS, suggestedPeople };
  }
  const like = `%${query.toLowerCase()}%`;
  const prefix = `${query.toLowerCase()}%`;
  const [recipes, people] = await Promise.all([
    scope === "people" ? Promise.resolve([]) : searchRecipes(like, prefix, query.toLowerCase(), viewer),
    scope === "recipes" ? Promise.resolve([]) : searchPeople(like, prefix, viewer),
  ]);
  return { query, recipes, people, suggestions: SUGGESTIONS, suggestedPeople: [] };
}

async function searchRecipes(like: string, prefix: string, exact: string, viewer: string) {
  const rows = await sql<Record<string, unknown>>(
    `select * from (
        select 'recipe' as kind, r.id, r.slug, r.title, r.cover_url as image,
          (r.cover_url like '/api/media/%' and exists (
            select 1 from media m where m.id = substr(r.cover_url, 12) and m.mime like 'video/%'
          )) as video,
          u.display_name as author, u.username, (r.prep_minutes + r.cook_minutes) as minutes,
          coalesce((select string_agg(tag, ' ' order by tag) from recipe_tags t where t.recipe_id = r.id), '') as tags,
          '' as notes,
          case
            when lower(r.title) = $3 then 0
            when lower(r.title) like $4 then 1
            when lower(r.title) like $2 then 2
            when exists (select 1 from recipe_tags t where t.recipe_id = r.id and lower(t.tag) like $2) then 3
            when exists (select 1 from ingredients i where i.recipe_id = r.id and lower(i.name) like $2) then 4
            when lower(r.description) like $2 then 5
            else 6
          end as rank
        from recipes r
        join users u on u.id = r.author_id
        where ${visible("u.id")}
          and (
            lower(r.title) like $2
            or lower(r.description) like $2
            or exists (select 1 from recipe_tags t where t.recipe_id = r.id and lower(t.tag) like $2)
            or exists (select 1 from ingredients i where i.recipe_id = r.id and lower(i.name) like $2)
            or exists (select 1 from steps s where s.recipe_id = r.id and lower(s.body) like $2)
          )
        union all
        select 'post' as kind, p.id, r.slug, coalesce(r.title, 'Cooked dish') as title, p.photo_url as image,
          false as video, u.display_name as author, u.username, 0 as minutes, '' as tags,
          coalesce(p.notes, '') as notes,
          case
            when lower(coalesce(r.title, '')) like $4 then 2
            when lower(coalesce(p.notes, '')) like $4 then 2
            when lower(coalesce(p.notes, '')) like $2 or lower(coalesce(r.title, '')) like $2 then 5
            else 6
          end as rank
        from posts p
        join users u on u.id = p.author_id
        left join recipes r on r.id = p.recipe_id
        where ${visible("u.id")}
          and (
            lower(coalesce(p.notes, '')) like $2
            or lower(coalesce(r.title, '')) like $2
          )
      ) hits
      order by rank, title
      limit 24`,
    [viewer, like, exact, prefix],
  );
  return rows.map(
    (row): SearchRecipe => ({
      kind: row.kind === "post" ? "post" : "recipe",
      id: String(row.id),
      slug: row.slug ? String(row.slug) : null,
      title: String(row.title),
      image: String(row.image ?? ""),
      video: Boolean(row.video),
      author: String(row.author),
      username: String(row.username),
      minutes: asNum(row.minutes),
      tags: String(row.tags ?? "")
        .split(" ")
        .filter(Boolean)
        .slice(0, 3),
      notes: String(row.notes ?? ""),
    }),
  );
}

async function searchPeople(like: string, prefix: string, viewer: string) {
  const rows = await sql<Record<string, unknown>>(
    `select u.username, u.display_name, u.first_name, u.last_name, u.bio, u.avatar_url, u.hue,
        (select count(*)::int from recipes r where r.author_id = u.id) as recipe_count,
        (select count(*)::int from follows f where f.following_id = u.id) as follower_count,
        exists(select 1 from follows f where f.follower_id = $1 and f.following_id = u.id) as following,
        (u.id = $1) as is_self,
        case
          when lower(u.username) = replace($3, '%', '') then 0
          when lower(u.username) like $3 then 1
          when lower(u.display_name) like $3 or lower(u.first_name) like $3 or lower(u.last_name) like $3 then 2
          when lower(u.display_name) like $2 or lower(u.first_name) like $2 or lower(u.last_name) like $2 or lower(u.username) like $2 then 3
          else 4
        end as rank
     from users u
     where ${visible("u.id")}
       and (
         lower(u.username) like $2
         or lower(u.display_name) like $2
         or lower(u.first_name) like $2
         or lower(u.last_name) like $2
         or lower(u.bio) like $2
       )
     order by rank, u.display_name
     limit 20`,
    [viewer, like, prefix],
  );
  return rows.map(mapPerson);
}

async function peopleByUsernames(usernames: string[], viewer: string) {
  if (!usernames.length) return [];
  const placeholders = usernames.map((_, index) => `$${index + 2}`).join(", ");
  const rows = await sql<Record<string, unknown>>(
    `select u.username, u.display_name, u.first_name, u.last_name, u.bio, u.avatar_url, u.hue,
        (select count(*)::int from recipes r where r.author_id = u.id) as recipe_count,
        (select count(*)::int from follows f where f.following_id = u.id) as follower_count,
        exists(select 1 from follows f where f.follower_id = $1 and f.following_id = u.id) as following,
        (u.id = $1) as is_self
     from users u
     where u.username in (${placeholders})`,
    [viewer, ...usernames],
  );
  const byName = new Map(rows.map((row) => [String(row.username), mapPerson(row)]));
  return usernames.map((username) => byName.get(username)).filter((person): person is SearchPerson => Boolean(person));
}

function mapPerson(row: Record<string, unknown>): SearchPerson {
  return {
    username: String(row.username),
    displayName: String(row.display_name),
    firstName: String(row.first_name ?? ""),
    lastName: String(row.last_name ?? ""),
    bio: String(row.bio ?? ""),
    avatarUrl: String(row.avatar_url ?? ""),
    hue: asNum(row.hue),
    recipeCount: asNum(row.recipe_count),
    followerCount: asNum(row.follower_count),
    following: Boolean(row.following),
    isSelf: Boolean(row.is_self),
  };
}

function visible(column: string) {
  return `(
    $1 = ''
    or ${column} not in (
      select blocked_id from blocks where blocker_id = $1
      union
      select blocker_id from blocks where blocked_id = $1
    )
  )`;
}
