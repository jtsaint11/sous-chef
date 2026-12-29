import { prepareDb } from "./auth";
import { sql } from "./db";
import { asFlag, asNum } from "./format";
import { getSuggested } from "./data";
import { notHiddenAuthor, notHiddenFor, recipeIsPublic } from "./visibility";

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

export type DiscoveryVibe = {
  id: string;
  label: string;
};

export type SearchResult = {
  query: string;
  recipes: SearchRecipe[];
  people: SearchPerson[];
  suggestions: string[];
  suggestedPeople: SearchPerson[];
  discover: SearchRecipe[];
  vibes: DiscoveryVibe[];
  vibe: string;
};

const SUGGESTIONS = ["citrus", "weeknight", "shrimp", "chicken", "salad", "pasta"];

export const DISCOVERY_VIBES: DiscoveryVibe[] = [
  { id: "curated", label: "Curated" },
  { id: "trending", label: "Trending" },
  { id: "quick", label: "Quick" },
  { id: "pasta", label: "Pasta" },
  { id: "protein", label: "High Protein" },
  { id: "comfort", label: "Comfort" },
  { id: "citrus", label: "Citrus" },
  { id: "baking", label: "Baking" },
];

const VIBE_IDS = new Set(DISCOVERY_VIBES.map((item) => item.id));

export async function searchKitchen(
  raw: string,
  viewerId: string,
  scope: "all" | "recipes" | "people" = "all",
  vibe = "curated",
): Promise<SearchResult> {
  await prepareDb();
  const query = raw.trim().slice(0, 80);
  const viewer = viewerId || "";
  const normalized = vibe === "foryou" ? "curated" : vibe;
  const selected = VIBE_IDS.has(normalized) ? normalized : "curated";
  if (!query) {
    const [suggested, discover] = await Promise.all([getSuggested(viewer), discoverKitchen(viewer, selected)]);
    const suggestedPeople = await peopleByUsernames(
      suggested.map((person) => person.username),
      viewer,
    );
    return {
      query,
      recipes: [],
      people: [],
      suggestions: SUGGESTIONS,
      suggestedPeople,
      discover,
      vibes: DISCOVERY_VIBES,
      vibe: selected,
    };
  }
  const like = `%${query.toLowerCase()}%`;
  const prefix = `${query.toLowerCase()}%`;
  const [recipes, people] = await Promise.all([
    scope === "people" ? Promise.resolve([]) : searchRecipes(like, prefix, query.toLowerCase(), viewer),
    scope === "recipes" ? Promise.resolve([]) : searchPeople(like, prefix, viewer),
  ]);
  return {
    query,
    recipes,
    people,
    suggestions: SUGGESTIONS,
    suggestedPeople: [],
    discover: [],
    vibes: DISCOVERY_VIBES,
    vibe: selected,
  };
}

async function searchRecipes(like: string, prefix: string, exact: string, viewer: string) {
  const rows = await sql<Record<string, unknown>>(
    `select * from (
        select 'recipe' as kind, r.id, r.slug, r.title, r.cover_url as image,
          (
            exists (
              select 1 from gallery g
              where g.target_type = 'recipe' and g.target_id = r.id and g.position = 1 and g.kind = 'video'
            )
            or r.cover_url ~* '\\.(mp4|mov|m4v|webm|3gp)$'
          ) as video,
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
          and ${recipeIsPublic("r")}
          and ${notHiddenFor("$1", "recipe", "r.id")}
          and ${notHiddenAuthor("$1", "u.id")}
          and (
            lower(r.title) like $2
            or lower(r.description) like $2
            or exists (select 1 from recipe_tags t where t.recipe_id = r.id and lower(t.tag) like $2)
            or exists (select 1 from ingredients i where i.recipe_id = r.id and lower(i.name) like $2)
            or exists (select 1 from steps s where s.recipe_id = r.id and lower(s.body) like $2)
          )
        union all
        select 'post' as kind, p.id, r.slug, coalesce(r.title, 'Cooked dish') as title, p.photo_url as image,
          (
            exists (
              select 1 from gallery g
              where g.target_type = 'post' and g.target_id = p.id and g.position = 1 and g.kind = 'video'
            )
            or coalesce(p.photo_url, '') ~* '\\.(mp4|mov|m4v|webm|3gp)$'
          ) as video,
          u.display_name as author, u.username, 0 as minutes, '' as tags,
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
          and (r.id is null or ${recipeIsPublic("r")})
          and ${notHiddenFor("$1", "post", "p.id")}
          and ${notHiddenAuthor("$1", "u.id")}
          and (
            lower(coalesce(p.notes, '')) like $2
            or lower(coalesce(r.title, '')) like $2
          )
      ) hits
      order by rank, title
      limit 24`,
    [viewer, like, exact, prefix],
  );
  return rows.map(mapRecipe);
}

async function discoverKitchen(viewer: string, vibe: string) {
  const rows = await sql<Record<string, unknown>>(
    `select * from (
        select 'recipe' as kind, r.id, r.slug, r.title, r.cover_url as image,
          (
            exists (
              select 1 from gallery g
              where g.target_type = 'recipe' and g.target_id = r.id and g.position = 1 and g.kind = 'video'
            )
            or r.cover_url ~* '\\.(mp4|mov|m4v|webm|3gp)$'
          ) as video,
          u.display_name as author, u.username, (r.prep_minutes + r.cook_minutes) as minutes,
          coalesce((select string_agg(tag, ' ' order by tag) from recipe_tags t where t.recipe_id = r.id), '') as tags,
          coalesce(r.description, '') as notes,
          r.created_at,
          (select count(*)::int from likes l where l.target_type = 'recipe' and l.target_id = r.id) as likes,
          (select count(*)::int from bookmarks b where b.target_type = 'recipe' and b.target_id = r.id) as saves
        from recipes r
        join users u on u.id = r.author_id
        where ${visible("u.id")}
          and ${recipeIsPublic("r")}
          and ${notHiddenFor("$1", "recipe", "r.id")}
          and ${notHiddenAuthor("$1", "u.id")}
        union all
        select 'post' as kind, p.id, r.slug, coalesce(r.title, 'Cooked dish') as title, p.photo_url as image,
          (
            exists (
              select 1 from gallery g
              where g.target_type = 'post' and g.target_id = p.id and g.position = 1 and g.kind = 'video'
            )
            or coalesce(p.photo_url, '') ~* '\\.(mp4|mov|m4v|webm|3gp)$'
          ) as video,
          u.display_name as author, u.username,
          coalesce(r.prep_minutes + r.cook_minutes, 0) as minutes,
          coalesce((select string_agg(tag, ' ' order by tag) from recipe_tags t where t.recipe_id = p.recipe_id), '') as tags,
          coalesce(p.notes, '') as notes,
          p.created_at,
          (select count(*)::int from likes l where l.target_type = 'post' and l.target_id = p.id) as likes,
          (select count(*)::int from bookmarks b where b.target_type = 'post' and b.target_id = p.id) as saves
        from posts p
        join users u on u.id = p.author_id
        left join recipes r on r.id = p.recipe_id
        where ${visible("u.id")}
          and (r.id is null or ${recipeIsPublic("r")})
          and ${notHiddenFor("$1", "post", "p.id")}
          and ${notHiddenAuthor("$1", "u.id")}
      ) hits
      where coalesce(image, '') <> ''
      order by created_at desc
      limit 80`,
    [viewer],
  );
  const items = rows.map((row) => ({
    ...mapRecipe(row),
    likes: asNum(row.likes),
    saves: asNum(row.saves),
    createdAt: String(row.created_at ?? ""),
  }));
  const matched = items.filter((item) => matchesVibe(item, vibe));
  const ranked =
    vibe === "trending"
      ? [...matched].sort((a, b) => b.likes + b.saves * 2 - (a.likes + a.saves * 2) || b.createdAt.localeCompare(a.createdAt))
      : vibe === "curated"
        ? mixDiscovery(matched)
        : matched;
  return ranked.slice(0, 36).map((item) => ({
    kind: item.kind,
    id: item.id,
    slug: item.slug,
    title: item.title,
    image: item.image,
    video: item.video,
    author: item.author,
    username: item.username,
    minutes: item.minutes,
    tags: item.tags,
    notes: item.notes,
  }));
}

function mixDiscovery(items: Array<SearchRecipe & { likes: number; saves: number; createdAt: string }>) {
  const recipes = items.filter((item) => item.kind === "recipe");
  const posts = items.filter((item) => item.kind === "post");
  const mixed: typeof items = [];
  const max = Math.max(recipes.length, posts.length);
  for (let index = 0; index < max; index += 1) {
    if (recipes[index]) mixed.push(recipes[index]);
    if (posts[index]) mixed.push(posts[index]);
  }
  return mixed;
}

function matchesVibe(item: SearchRecipe, vibe: string) {
  const hay = `${item.title} ${item.tags.join(" ")} ${item.notes}`.toLowerCase();
  if (vibe === "quick") return item.minutes > 0 && item.minutes <= 30;
  if (vibe === "pasta") return /pasta|penne|noodle|spaghetti/.test(hay);
  if (vibe === "protein") return /chicken|shrimp|salmon|pork|fish|beef|tofu/.test(hay);
  if (vibe === "comfort") return /sunday|gumbo|pasta|skillet|roast|weeknight|comfort/.test(hay);
  if (vibe === "citrus") return /citrus|orange|lemon|lime/.test(hay);
  if (vibe === "baking") return /dessert|cake|pistachio|raspberry|bake|pastry/.test(hay);
  return true;
}

function mapRecipe(row: Record<string, unknown>): SearchRecipe {
  return {
    kind: row.kind === "post" ? "post" : "recipe",
    id: String(row.id),
    slug: row.slug ? String(row.slug) : null,
    title: String(row.title),
    image: String(row.image ?? ""),
    video: asFlag(row.video),
    author: String(row.author),
    username: String(row.username),
    minutes: asNum(row.minutes),
    tags: String(row.tags ?? "")
      .split(" ")
      .filter(Boolean)
      .slice(0, 3),
    notes: String(row.notes ?? ""),
  };
}

async function searchPeople(like: string, prefix: string, viewer: string) {
  const rows = await sql<Record<string, unknown>>(
    `select u.username, u.display_name, u.first_name, u.last_name, u.bio, u.avatar_url, u.hue,
        (select count(*)::int from recipes r where r.author_id = u.id and ${recipeIsPublic("r")}) as recipe_count,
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
        (select count(*)::int from recipes r where r.author_id = u.id and ${recipeIsPublic("r")}) as recipe_count,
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
