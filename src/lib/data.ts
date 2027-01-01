import { cache } from "react";
import { one, sql } from "./db";
import { prepareDb } from "./auth";
import { asFlag, asIso, asNum, asRole } from "./format";
import { clampFocal } from "./focal";
import { bustMedia, looksLikeVideo, mediaKey, posterPath } from "./media-url";
import { attachGallery } from "./social";
import { uniqueCookCountSql } from "./cook-count";
import { notHiddenAuthor, notHiddenFor, recipeIsPublic, recipeReadable } from "./visibility";
import type {
  ChallengeEntry,
  Comment,
  CookedCard,
  DemoCook,
  FeedItem,
  Ingredient,
  LineageNode,
  NotificationItem,
  Rail,
  SessionUser,
  Step,
  StepClip,
  StoryCook,
  Submittable,
} from "./types";

function pulse(type: "post" | "recipe", id: string) {
  return `
    (select count(*)::int from reactions x where x.target_type = '${type}' and x.target_id = ${id} and x.emoji = 'fire') as fire_count,
    (select count(*)::int from reactions x where x.target_type = '${type}' and x.target_id = ${id} and x.emoji = 'need') as need_count,
    (select count(*)::int from reactions x where x.target_type = '${type}' and x.target_id = ${id} and x.emoji = 'kiss') as kiss_count,
    exists(select 1 from reactions x where x.user_id = $1 and x.target_type = '${type}' and x.target_id = ${id} and x.emoji = 'fire') as my_fire,
    exists(select 1 from reactions x where x.user_id = $1 and x.target_type = '${type}' and x.target_id = ${id} and x.emoji = 'need') as my_need,
    exists(select 1 from reactions x where x.user_id = $1 and x.target_type = '${type}' and x.target_id = ${id} and x.emoji = 'kiss') as my_kiss,
    exists(select 1 from bookmarks b where b.user_id = $1 and b.target_type = '${type}' and b.target_id = ${id}) as bookmarked,
        (select coalesce(string_agg(tag, ',' order by tag), '') from recipe_tags t where t.recipe_id = r.id) as tags,
    coalesce(r.prep_minutes, 0) as prep_minutes,
    coalesce(r.cook_minutes, 0) as cook_minutes,
    coalesce(r.prep_minutes + r.cook_minutes, 0) as minutes`;
}

function notBlocked(column: string) {
  return `(
    $1 = ''
    or ${column} not in (
      select blocked_id from blocks where blocker_id = $1
      union
      select blocker_id from blocks where blocked_id = $1
    )
  )`;
}

function mapFeed(row: Record<string, unknown>): FeedItem {
  return {
    kind: row.kind === "recipe" ? "recipe" : "post",
    id: String(row.id),
    createdAt: asIso(row.created_at),
    title: String(row.title),
    body: String(row.body ?? ""),
    image: String(row.image),
    imageAlt: String(row.image_alt),
    username: String(row.username),
    displayName: String(row.display_name),
    role: asRole(row.role),
    neighborhood: String(row.neighborhood ?? "").trim(),
    hue: asNum(row.hue),
    avatarUrl: String(row.avatar_url ?? ""),
    recipeId: row.recipe_id ? String(row.recipe_id) : null,
    recipeTitle: row.recipe_title ? String(row.recipe_title) : null,
    recipeSlug: row.recipe_slug ? String(row.recipe_slug) : null,
    remixed: asFlag(row.remixed),
    parentSlug: row.parent_slug ? String(row.parent_slug) : null,
    parentTitle: row.parent_title ? String(row.parent_title) : null,
    parentUsername: row.parent_username ? String(row.parent_username) : null,
    likeCount: asNum(row.like_count),
    commentCount: asNum(row.comment_count),
    liked: asFlag(row.liked),
    latestComment: row.latest_comment ? String(row.latest_comment) : null,
    latestCommentAuthor: row.latest_comment_author ? String(row.latest_comment_author) : null,
    fire: asNum(row.fire_count),
    need: asNum(row.need_count),
    kiss: asNum(row.kiss_count),
    myFire: asFlag(row.my_fire),
    myNeed: asFlag(row.my_need),
    myKiss: asFlag(row.my_kiss),
    bookmarked: asFlag(row.bookmarked),
    tags: String(row.tags ?? "")
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean),
    minutes: asNum(row.minutes),
    prepMinutes: asNum(row.prep_minutes),
    cookMinutes: asNum(row.cook_minutes),
    servings: asNum(row.servings),
    cookedCount: asNum(row.cooked_count),
    following: asFlag(row.following_author),
    media: [],
    reason: "",
    saveCount: asNum(row.save_count),
    remixCount: asNum(row.remix_count),
  };
}

async function withStepMedia<T extends { kind: "post" | "recipe"; id: string; image: string; imageAlt: string; media: { url: string; kind: "image" | "video"; alt: string }[] }>(items: T[]) {
  const recipeIds = items.filter((item) => item.kind === "recipe").map((item) => item.id);
  if (!recipeIds.length) return items;
  const rows = await sql<Record<string, unknown>>(
    `select s.recipe_id, s.position as step_position, coalesce(c.position, 1) as clip_position,
        coalesce(c.video_url, s.video_url) as url, coalesce(c.kind, 'video') as kind
     from steps s
     left join step_clips c on c.step_id = s.id
     where s.recipe_id = any($1::text[])
       and coalesce(c.video_url, s.video_url, '') <> ''
     order by s.position, coalesce(c.position, 1)`,
    [recipeIds],
  );
  const extra = new Map<string, { url: string; kind: "image" | "video"; alt: string }[]>();
  for (const row of rows) {
    const id = String(row.recipe_id);
    const list = extra.get(id) ?? [];
    list.push({
      url: mediaKey(String(row.url)),
      kind: row.kind === "image" ? "image" : "video",
      alt: "",
    });
    extra.set(id, list);
  }
  return items.map((item) => {
    if (item.kind !== "recipe") return item;
    const media = item.media.map((slide) => ({ ...slide, url: mediaKey(slide.url) }));
    const seen = new Set(media.map((slide) => mediaKey(slide.url)));
    const cover = mediaKey(item.image);
    if (cover && !seen.has(cover)) {
      const known = media.find((slide) => mediaKey(slide.url) === cover);
      media.unshift({
        url: cover,
        kind: known?.kind ?? (looksLikeVideo(cover) ? "video" : "image"),
        alt: item.imageAlt,
      });
      seen.add(cover);
    }
    for (const clip of extra.get(item.id) ?? []) {
      const key = mediaKey(clip.url);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      media.push({ ...clip, url: key });
    }
    return { ...item, media };
  });
}

export async function getFeed(mode: "foryou" | "curated" | "following" | "explore", viewerId: string, limit = 30) {
  await prepareDb();
  const viewer = viewerId || "";
  const curated = mode === "foryou" || mode === "curated";
  const scope =
    mode === "following"
      ? "u.id in (select following_id from follows where follower_id = $1)"
      : "true";
  const recipePublic = `${recipeIsPublic("r")} and ${notHiddenFor("$1", "recipe", "r.id")} and ${notHiddenAuthor("$1", "u.id")}`;
  const postPublic = `(p.recipe_id is null or ${recipeIsPublic("r")}) and ${notHiddenFor("$1", "post", "p.id")} and ${notHiddenAuthor("$1", "u.id")}`;
  const rows = await sql<Record<string, unknown>>(
    `select * from (
      select
        'post'::text as kind,
        p.id,
        p.created_at,
        coalesce(r.title, 'A dish') as title,
        p.notes as body,
        p.photo_url as image,
        p.image_alt,
        u.username,
        u.display_name,
        u.role,
        u.neighborhood,
        u.hue,
        u.avatar_url,
        r.id as recipe_id,
        r.title as recipe_title,
        r.slug as recipe_slug,
        (r.forked_from_id is not null) as remixed,
        ${pulse("post", "p.id")},
        (select count(*)::int from likes l where l.target_type = 'post' and l.target_id = p.id) as like_count,
        (select count(*)::int from comments c where c.target_type = 'post' and c.target_id = p.id and ${notBlocked("c.author_id")}) as comment_count,
        exists(select 1 from likes l where l.user_id = $1 and l.target_type = 'post' and l.target_id = p.id) as liked,
        (select count(*)::int from bookmarks b where b.target_type = 'post' and b.target_id = p.id) as save_count,
        (select count(*)::int from recipes rx where rx.forked_from_id = p.recipe_id and ${recipeIsPublic("rx")}) as remix_count,
        exists(select 1 from follows f where f.follower_id = $1 and f.following_id = u.id) as following_author,
        coalesce(r.servings, 0) as servings,
        (select count(*)::int from posts cooked where cooked.recipe_id = p.recipe_id) as cooked_count,
        (
          select c.body from comments c
          where c.target_type = 'post' and c.target_id = p.id and ${notBlocked("c.author_id")}
          order by c.created_at desc limit 1
        ) as latest_comment,
        (
          select cu.display_name from comments c
          join users cu on cu.id = c.author_id
          where c.target_type = 'post' and c.target_id = p.id and ${notBlocked("c.author_id")}
          order by c.created_at desc limit 1
        ) as latest_comment_author,
        parent.slug as parent_slug,
        parent.title as parent_title,
        pu.username as parent_username
      from posts p
      join users u on u.id = p.author_id
      left join recipes r on r.id = p.recipe_id
      left join recipes parent on parent.id = r.forked_from_id and (${recipeIsPublic("parent")} or parent.author_id = $1)
      left join users pu on pu.id = parent.author_id
      where ${scope} and ${notBlocked("u.id")} and ${postPublic}
      union all
      select
        'recipe'::text,
        r.id,
        r.created_at,
        r.title,
        r.description,
        r.cover_url,
        r.image_alt,
        u.username,
        u.display_name,
        u.role,
        u.neighborhood,
        u.hue,
        u.avatar_url,
        r.id,
        r.title,
        r.slug,
        (r.forked_from_id is not null),
        ${pulse("recipe", "r.id")},
        (select count(*)::int from likes l where l.target_type = 'recipe' and l.target_id = r.id),
        (select count(*)::int from comments c where c.target_type = 'recipe' and c.target_id = r.id and ${notBlocked("c.author_id")}),
        exists(select 1 from likes l where l.user_id = $1 and l.target_type = 'recipe' and l.target_id = r.id),
        (select count(*)::int from bookmarks b where b.target_type = 'recipe' and b.target_id = r.id),
        (select count(*)::int from recipes rx where rx.forked_from_id = r.id and ${recipeIsPublic("rx")}),
        exists(select 1 from follows f where f.follower_id = $1 and f.following_id = u.id),
        coalesce(r.servings, 0),
        (select count(*)::int from posts cooked where cooked.recipe_id = r.id),
        (
          select c.body from comments c
          where c.target_type = 'recipe' and c.target_id = r.id and ${notBlocked("c.author_id")}
          order by c.created_at desc limit 1
        ),
        (
          select cu.display_name from comments c
          join users cu on cu.id = c.author_id
          where c.target_type = 'recipe' and c.target_id = r.id and ${notBlocked("c.author_id")}
          order by c.created_at desc limit 1
        ),
        parent.slug,
        parent.title,
        pu.username
      from recipes r
      join users u on u.id = r.author_id
      left join recipes parent on parent.id = r.forked_from_id and (${recipeIsPublic("parent")} or parent.author_id = $1)
      left join users pu on pu.id = parent.author_id
      where ${scope} and ${notBlocked("u.id")} and ${recipePublic}
    ) feed
    order by created_at desc
    limit $2`,
    [viewer, curated ? Math.max(limit, 48) : limit],
  );
  const mapped = await withStepMedia(await attachGallery(rows.map(mapFeed)));
  if (!curated) {
    return mapped.slice(0, limit).map((item) => ({ ...item, tags: item.tags.slice(0, 3) }));
  }
  const curatedRows = await sql<{ id: string; curated_order: number | null; is_curated: boolean; cover_url: string; steps: number }>(
    `select r.id, r.curated_order, r.is_curated, r.cover_url,
        (select count(*)::int from steps s where s.recipe_id = r.id) as steps
     from recipes r
     where r.id = any($1::text[])`,
    [mapped.filter((item) => item.kind === "recipe").map((item) => item.id)],
  );
  const meta = new Map(curatedRows.map((row) => [row.id, row]));
  const ranked = [...mapped].sort((a, b) => curatedScore(b, meta) - curatedScore(a, meta) || b.createdAt.localeCompare(a.createdAt));
  return ranked.slice(0, limit).map((item) => ({
    ...item,
    reason: item.kind === "recipe" && meta.get(item.id)?.is_curated ? "Featured in the kitchen" : "From the curated table",
    tags: item.tags.slice(0, 3),
  }));
}

function curatedScore(
  item: { kind: "post" | "recipe"; id: string; image: string },
  meta: Map<string, { curated_order: number | null; is_curated: boolean; cover_url: string; steps: number }>,
) {
  if (item.kind !== "recipe") return 10;
  const row = meta.get(item.id);
  if (row?.is_curated) return 1000 - (row.curated_order ?? 99);
  const quality = Boolean(item.image) && (row?.steps ?? 0) > 0 ? 40 : 0;
  return 20 + quality;
}

export type FollowPerson = {
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  hue: number;
  isFollowing: boolean;
  isSelf: boolean;
};

export async function getFollowList(
  username: string,
  viewer: SessionUser | null,
  list: "followers" | "following",
  offset = 0,
  limit = 40,
) {
  await prepareDb();
  const owner = await one<{ id: string }>(`select id from users where username = $1`, [username]);
  if (!owner) return null;
  const viewerId = viewer?.id ?? "";
  const join = list === "followers" ? "f.follower_id" : "f.following_id";
  const where = list === "followers" ? "f.following_id" : "f.follower_id";
  const rows = await sql<Record<string, unknown>>(
    `select u.username, u.display_name, u.bio, u.avatar_url, u.hue,
        exists(select 1 from follows mine where mine.follower_id = $2 and mine.following_id = u.id) as is_following,
        (u.id = $2) as is_self
     from follows f
     join users u on u.id = ${join}
     where ${where} = $1
       and ${notBlocked("u.id")}
     order by f.created_at desc
     limit $3 offset $4`,
    [owner.id, viewerId, limit, offset],
  );
  return {
    list,
    people: rows.map((row) => ({
      username: String(row.username),
      displayName: String(row.display_name),
      bio: String(row.bio ?? ""),
      avatarUrl: String(row.avatar_url ?? ""),
      hue: asNum(row.hue),
      isFollowing: asFlag(row.is_following),
      isSelf: asFlag(row.is_self),
    })),
    nextOffset: rows.length === limit ? offset + limit : null,
  };
}

export async function getSuggested(viewerId: string) {
  await prepareDb();
  const viewer = viewerId || "";
  const rows = await sql<Record<string, unknown>>(
    `select u.username, u.display_name, u.role, u.neighborhood, u.hue, u.bio, u.avatar_url,
        (select count(*)::int from follows f where f.following_id = u.id) as followers
     from users u
     where ($1 = '' or u.id <> $1)
       and ($1 = '' or u.id not in (select following_id from follows where follower_id = $1))
       and ${notBlocked("u.id")}
     order by followers desc, u.display_name
     limit 4`,
    [viewer],
  );
  return rows.map(mapPerson);
}

function mapPerson(row: Record<string, unknown>): DemoCook {
  return {
    username: String(row.username),
    displayName: String(row.display_name),
    role: asRole(row.role),
    neighborhood: String(row.neighborhood ?? "").trim(),
    hue: asNum(row.hue),
    bio: String(row.bio ?? ""),
    avatarUrl: String(row.avatar_url ?? ""),
  };
}

export const listDemos = cache(async (): Promise<DemoCook[]> => {
  await prepareDb();
  const rows = await sql<Record<string, unknown>>(
    `select username, display_name, role, neighborhood, hue, bio, avatar_url from users where is_demo`,
  );
  const order = ["maya", "dre", "linh", "sofia", "camille", "marcus", "priya", "elena"];
  return rows
    .map(mapPerson)
    .sort((a, b) => order.indexOf(a.username) - order.indexOf(b.username));
});

export async function unreadCount(userId: string) {
  await prepareDb();
  const row = await one<{ n: number }>(
    `select count(*)::int as n from notifications where user_id = $1 and read_at is null`,
    [userId],
  );
  return asNum(row?.n);
}

async function loadComments(type: "post" | "recipe", id: string, viewerId: string): Promise<Comment[]> {
  const rows = await sql<Record<string, unknown>>(
    `select c.id, c.body, c.created_at, u.username, u.display_name, u.hue, u.avatar_url, (u.id = $1 and $1 <> '') as mine
     from comments c
     join users u on u.id = c.author_id
     where c.target_type = $2 and c.target_id = $3 and ${notBlocked("u.id")}
     order by c.created_at asc
     limit 80`,
    [viewerId || "", type, id],
  );
  return rows.map((row) => ({
    id: String(row.id),
    body: String(row.body),
    createdAt: asIso(row.created_at),
    username: String(row.username),
    displayName: String(row.display_name),
    hue: asNum(row.hue),
    avatarUrl: String(row.avatar_url ?? ""),
    mine: asFlag(row.mine),
  }));
}

export async function getRecipe(slug: string, viewer: SessionUser | null) {
  await prepareDb();
  const viewerId = viewer?.id ?? "";
  const row = await one<Record<string, unknown>>(
    `select r.*, u.username, u.display_name, u.role, u.neighborhood, u.hue, u.bio, u.avatar_url,
        (select count(*)::int from likes l where l.target_type = 'recipe' and l.target_id = r.id) as like_count,
        ${uniqueCookCountSql("r.id")} as cook_count,
        exists(select 1 from likes l where l.user_id = $2 and l.target_type = 'recipe' and l.target_id = r.id) as liked,
        exists(select 1 from bookmarks b where b.user_id = $2 and b.target_type = 'recipe' and b.target_id = r.id) as bookmarked,
        exists(select 1 from follows f where f.follower_id = $2 and f.following_id = r.author_id) as following,
        exists(select 1 from blocks b where b.blocker_id = $2 and b.blocked_id = r.author_id) as blocked_by_me,
        exists(select 1 from blocks b where b.blocker_id = r.author_id and b.blocked_id = $2) as blocked_me,
        p.slug as parent_slug, p.title as parent_title, pu.username as parent_username, pu.display_name as parent_name
     from recipes r
     join users u on u.id = r.author_id
     left join recipes p on p.id = r.forked_from_id and ${recipeReadable("p", "$2")}
     left join users pu on pu.id = p.author_id
     where r.slug = $1`,
    [slug, viewerId],
  );
  if (!row) return null;
  if (viewerId && asFlag(row.blocked_me)) return { hidden: true as const };
  const visibility = row.visibility === "private" ? "private" : "public";
  const hidden = asFlag(row.hidden) || row.moderation_status === "removed";
  const queued = row.moderation_status === "queued";
  const isAuthor = viewer?.id === String(row.author_id);
  if ((visibility === "private" || hidden || queued) && !isAuthor) return null;
  if (viewerId && !isAuthor) {
    const reported = await one(
      `select 1 as ok from hidden_for where user_id = $1 and ((target_type = 'recipe' and target_id = $2) or (target_type = 'user' and target_id = $3))`,
      [viewerId, String(row.id), String(row.author_id)],
    );
    if (reported) return { hidden: true as const };
  }
  const id = String(row.id);
  const [ingredients, steps, clipRows, tags, lineage, remixRows, cooked, comments, entered] = await Promise.all([
    sql<Record<string, unknown>>(
      `select amount, unit, name, note, group_name from ingredients where recipe_id = $1 order by position`,
      [id],
    ),
    sql<Record<string, unknown>>(
      `select id, body, timer_seconds, video_url, title, note from steps where recipe_id = $1 order by position`,
      [id],
    ),
    sql<Record<string, unknown>>(
      `select c.step_id, c.video_url, c.kind, c.focal_x, c.focal_y
       from step_clips c
       join steps s on s.id = c.step_id
       where s.recipe_id = $1
       order by s.position, c.position`,
      [id],
    ),
    sql<{ tag: string }>(`select tag from recipe_tags where recipe_id = $1 order by tag`, [id]),
    sql<Record<string, unknown>>(
      `select r.id, r.slug, r.title, r.forked_from_id, u.username, u.display_name,
          (select coalesce(string_agg(label, '|' order by position), '') from recipe_tweaks t where t.recipe_id = r.id) as tweaks
       from recipes r join users u on u.id = r.author_id
       where r.root_id = $1 and ${recipeReadable("r", "$2")}
       order by r.created_at`,
      [String(row.root_id || id), viewerId],
    ),
    sql<Record<string, unknown>>(
      `select r.id, r.slug, r.title, r.cover_url, r.image_alt, u.username, u.display_name
       from recipes r join users u on u.id = r.author_id
       where r.forked_from_id = $2 and ${recipeIsPublic("r")} and ${notBlocked("u.id")}
       order by r.created_at desc
       limit 24`,
      [viewerId, id],
    ),
    sql<Record<string, unknown>>(
      `select p.id, p.notes, p.photo_url, p.image_alt, p.created_at, u.username, u.display_name, u.hue, u.neighborhood
       from posts p join users u on u.id = p.author_id
       where p.recipe_id = $2 and ${notBlocked("u.id")}
       order by p.created_at desc`,
      [viewerId, id],
    ),
    loadComments("recipe", id, viewerId),
    viewer
      ? one(
          `select 1 as ok from challenge_entries e
           join challenges c on c.id = e.challenge_id
           where c.is_current and e.recipe_id = $1`,
          [id],
        )
      : Promise.resolve(null),
  ]);
  const [gallery] = await attachGallery([{ kind: "recipe" as const, id, image: String(row.cover_url), imageAlt: String(row.image_alt) }]);
  return {
    hidden: false as const,
    id,
    slug: String(row.slug),
    media: gallery.media,
    title: String(row.title),
    description: String(row.description),
    image: String(row.cover_url),
    imageAlt: String(row.image_alt),
    prep: asNum(row.prep_minutes),
    cook: asNum(row.cook_minutes),
    servings: asNum(row.servings),
    difficulty: row.difficulty === "easy" || row.difficulty === "medium" || row.difficulty === "chef" ? row.difficulty : null,
    createdAt: asIso(row.created_at),
    forkedFromId: row.forked_from_id ? String(row.forked_from_id) : null,
    parent: row.parent_slug
      ? {
          slug: String(row.parent_slug),
          title: String(row.parent_title),
          username: String(row.parent_username),
          displayName: String(row.parent_name),
        }
      : null,
    author: {
      id: String(row.author_id),
      username: String(row.username),
      displayName: String(row.display_name),
      role: asRole(row.role),
      neighborhood: String(row.neighborhood ?? "").trim(),
      hue: asNum(row.hue),
      bio: String(row.bio ?? ""),
      avatarUrl: String(row.avatar_url ?? ""),
    },
    tags: tags.map((tag) => tag.tag),
    ingredients: ingredients.map(
      (item): Ingredient => ({
        amount: String(item.amount ?? ""),
        unit: String(item.unit ?? ""),
        name: String(item.name),
        note: String(item.note ?? ""),
        group: String(item.group_name ?? ""),
      }),
    ),
    steps: steps.map((step): Step => {
      const listed = clipRows
        .filter((clip) => String(clip.step_id) === String(step.id))
        .map((clip) => clipOf(String(clip.video_url), clip.kind === "image" ? "image" : "video", clip.focal_x, clip.focal_y));
      const clips = listed.length ? listed : step.video_url ? [clipOf(String(step.video_url), "video")] : [];
      return {
        title: String(step.title ?? ""),
        body: String(step.body),
        note: String(step.note ?? ""),
        timerSeconds: step.timer_seconds == null ? null : asNum(step.timer_seconds),
        videoUrl: clips[0]?.videoUrl ?? null,
        posterUrl: clips[0]?.posterUrl ?? null,
        clips,
      };
    }),
    lineage: lineage.map(
      (node): LineageNode => ({
        id: String(node.id),
        slug: String(node.slug),
        title: String(node.title),
        forkedFromId: node.forked_from_id ? String(node.forked_from_id) : null,
        username: String(node.username),
        displayName: String(node.display_name),
        tweaks: String(node.tweaks ?? "")
          .split("|")
          .map((item) => item.trim())
          .filter(Boolean),
      }),
    ),
    remixes: remixRows.map((item) => ({
      id: String(item.id),
      slug: String(item.slug),
      title: String(item.title),
      image: String(item.cover_url),
      imageAlt: String(item.image_alt),
      username: String(item.username),
      displayName: String(item.display_name),
    })),
    remixCount: remixRows.length,
    cooked: cooked.map(mapCooked),
    comments,
    likeCount: asNum(row.like_count),
    cookCount: asNum(row.cook_count),
    liked: asFlag(row.liked),
    bookmarked: asFlag(row.bookmarked),
    following: asFlag(row.following),
    blockedByMe: asFlag(row.blocked_by_me),
    isAuthor,
    entered: Boolean(entered),
    visibility,
    imported: asFlag(row.imported),
    sourceUrl: String(row.source_url ?? ""),
    sourceCreatorName: String(row.source_creator_name ?? ""),
    sourcePlatform: String(row.source_platform ?? ""),
  };
}

function mapCooked(row: Record<string, unknown>): CookedCard {
  return {
    id: String(row.id),
    notes: String(row.notes ?? ""),
    image: String(row.photo_url),
    imageAlt: String(row.image_alt),
    createdAt: asIso(row.created_at),
    username: String(row.username),
    displayName: String(row.display_name),
    hue: asNum(row.hue),
    neighborhood: String(row.neighborhood ?? "").trim(),
  };
}

export async function getPost(id: string, viewer: SessionUser | null) {
  await prepareDb();
  const viewerId = viewer?.id ?? "";
  const row = await one<Record<string, unknown>>(
    `select p.*, u.username, u.display_name, u.role, u.neighborhood, u.hue, u.avatar_url,
        r.slug as recipe_slug, r.title as recipe_title, r.forked_from_id,
        (select count(*)::int from likes l where l.target_type = 'post' and l.target_id = p.id) as like_count,
        exists(select 1 from likes l where l.user_id = $2 and l.target_type = 'post' and l.target_id = p.id) as liked,
        exists(select 1 from bookmarks b where b.user_id = $2 and b.target_type = 'post' and b.target_id = p.id) as bookmarked,
        exists(select 1 from blocks b where b.blocker_id = $2 and b.blocked_id = p.author_id) as blocked_by_me,
        exists(select 1 from blocks b where b.blocker_id = p.author_id and b.blocked_id = $2) as blocked_me
     from posts p
     join users u on u.id = p.author_id
     left join recipes r on r.id = p.recipe_id
     where p.id = $1`,
    [id, viewerId],
  );
  if (!row || (viewerId && asFlag(row.blocked_me))) return null;
  const comments = await loadComments("post", id, viewerId);
  const [gallery] = await attachGallery([{ kind: "post" as const, id: String(row.id), image: String(row.photo_url), imageAlt: String(row.image_alt) }]);
  return {
    id: String(row.id),
    notes: String(row.notes ?? ""),
    media: gallery.media,
    image: String(row.photo_url),
    imageAlt: String(row.image_alt),
    createdAt: asIso(row.created_at),
    recipeSlug: row.recipe_slug ? String(row.recipe_slug) : null,
    recipeTitle: row.recipe_title ? String(row.recipe_title) : null,
    remixed: Boolean(row.forked_from_id),
    author: {
      id: String(row.author_id),
      username: String(row.username),
      displayName: String(row.display_name),
      role: asRole(row.role),
      neighborhood: String(row.neighborhood ?? "").trim(),
      hue: asNum(row.hue),
      avatarUrl: String(row.avatar_url ?? ""),
    },
    likeCount: asNum(row.like_count),
    liked: asFlag(row.liked),
    bookmarked: asFlag(row.bookmarked),
    blockedByMe: asFlag(row.blocked_by_me),
    isAuthor: viewer?.id === String(row.author_id),
    comments,
  };
}

export async function getProfile(username: string, viewer: SessionUser | null) {
  await prepareDb();
  const viewerId = viewer?.id ?? "";
  const row = await one<Record<string, unknown>>(
    `select u.*,
        (select count(*)::int from follows f where f.following_id = u.id) as followers,
        (select count(*)::int from follows f where f.follower_id = u.id) as following_count,
        (select count(*)::int from recipes r where r.author_id = u.id and (u.id = $2 or ${recipeIsPublic("r")})) as recipe_count,
        (select count(*)::int from posts p where p.author_id = u.id) as cooked_count,
        (
          (select count(*)::int from likes l join recipes r on l.target_type = 'recipe' and l.target_id = r.id where r.author_id = u.id)
          + (select count(*)::int from likes l join posts p on l.target_type = 'post' and l.target_id = p.id where p.author_id = u.id)
        ) as like_count,
        (
          (select count(*)::int from bookmarks b join recipes r on b.target_type = 'recipe' and b.target_id = r.id where r.author_id = u.id)
          + (select count(*)::int from bookmarks b join posts p on b.target_type = 'post' and b.target_id = p.id where p.author_id = u.id)
        ) as save_count,
        (select count(*)::int from recipes rx join recipes r on rx.forked_from_id = r.id where r.author_id = u.id and ${recipeIsPublic("rx")}) as remix_count,
        exists(select 1 from follows f where f.follower_id = $2 and f.following_id = u.id) as following,
        exists(select 1 from blocks b where b.blocker_id = $2 and b.blocked_id = u.id) as blocked_by_me,
        exists(select 1 from blocks b where b.blocker_id = u.id and b.blocked_id = $2) as blocked_me
     from users u where u.username = $1`,
    [username, viewerId],
  );
  if (!row) return null;
  const id = String(row.id);
  const blockedMe = viewerId !== "" && asFlag(row.blocked_me);
  const [recipes, posts, peopleFollowers, peopleFollowing] = blockedMe
    ? [[], [], [], []]
    : await Promise.all([
        sql<Record<string, unknown>>(
          `select id, slug, title, cover_url, image_alt, description, created_at,
              (forked_from_id is not null) as remixed,
              (select count(*)::int from likes l where l.target_type = 'recipe' and l.target_id = recipes.id) as like_count,
              ${uniqueCookCountSql("recipes.id")} as cook_count,
              (
                exists (
                  select 1 from gallery g
                  where g.target_type = 'recipe' and g.target_id = recipes.id and g.position = 1 and g.kind = 'video'
                )
                or cover_url ~* '\\.(mp4|mov|m4v|webm|3gp)$'
              ) as cover_video
           from recipes where author_id = $1 and ($2 = $1 or ${recipeIsPublic("recipes")}) order by created_at desc limit 40`,
          [id, viewerId],
        ),
        sql<Record<string, unknown>>(
          `select p.id, p.notes, p.photo_url, p.image_alt, p.created_at, u.username, u.display_name, u.hue, u.neighborhood
           from posts p join users u on u.id = p.author_id
           where p.author_id = $1 order by p.created_at desc limit 40`,
          [id],
        ),
        sql<Record<string, unknown>>(
          `select u.username, u.display_name, u.role, u.neighborhood, u.hue, u.bio, u.avatar_url
           from follows f join users u on u.id = f.follower_id
           where f.following_id = $2 and ${notBlocked("u.id")}
           order by f.created_at desc limit 80`,
          [viewerId, id],
        ),
        sql<Record<string, unknown>>(
          `select u.username, u.display_name, u.role, u.neighborhood, u.hue, u.bio, u.avatar_url
           from follows f join users u on u.id = f.following_id
           where f.follower_id = $2 and ${notBlocked("u.id")}
           order by f.created_at desc limit 80`,
          [viewerId, id],
        ),
      ]);
  return {
    id,
    username: String(row.username),
    displayName: String(row.display_name),
    bio: String(row.bio ?? ""),
    avatarUrl: String(row.avatar_url ?? ""),
    coverUrl: row.cover_url ? String(row.cover_url) : "",
    role: asRole(row.role),
    neighborhood: String(row.neighborhood ?? "").trim(),
    hue: asNum(row.hue),
    followers: asNum(row.followers),
    followerCount: asNum(row.followers),
    followingCount: asNum(row.following_count),
    recipeCount: asNum(row.recipe_count),
    postCount: asNum(row.cooked_count),
    cookedCount: asNum(row.cooked_count),
    likeCount: asNum(row.like_count),
    saveCount: asNum(row.save_count),
    remixCount: asNum(row.remix_count),
    following: asFlag(row.following),
    blockedByMe: asFlag(row.blocked_by_me),
    blockedMe,
    isSelf: viewer?.id === id,
    recipes: recipes.map((recipe) => ({
      id: String(recipe.id),
      slug: String(recipe.slug),
      title: String(recipe.title),
      image: String(recipe.cover_url),
      imageAlt: String(recipe.image_alt),
      description: String(recipe.description),
      remixed: asFlag(recipe.remixed),
      video: asFlag(recipe.cover_video),
      likeCount: asNum(recipe.like_count),
      cookCount: asNum(recipe.cook_count),
    })),
    posts: posts.map(mapCooked),
    followerList: peopleFollowers.map(mapPerson),
    followingList: peopleFollowing.map(mapPerson),
  };
}

export async function getNotifications(userId: string): Promise<NotificationItem[]> {
  await prepareDb();
  const rows = await sql<Record<string, unknown>>(
    `select n.id, n.kind, n.href, n.message, n.created_at, n.read_at,
        u.username, u.display_name, u.hue, u.avatar_url,
        coalesce(
          (select r.cover_url from recipes r where n.href = '/recipes/' || r.slug),
          (select p.photo_url from posts p where n.href = '/p/' || p.id),
          (
            select coalesce(r.cover_url, p.photo_url)
            from messages m
            left join recipes r on m.share_type = 'recipe' and r.id = m.share_id
            left join posts p on m.share_type = 'post' and p.id = m.share_id
            where n.kind = 'share'
              and n.href = '/messages/' || m.conversation_id
              and m.share_id is not null
              and m.created_at <= n.created_at + interval '2 seconds'
            order by m.created_at desc
            limit 1
          )
        ) as image,
        (select r.slug from posts p join recipes r on r.id = p.recipe_id where n.href = '/p/' || p.id) as recipe_slug
     from notifications n
     left join users u on u.id = n.actor_id
     where n.user_id = $1
       and (
         n.actor_id is null
         or n.actor_id not in (
           select blocked_id from blocks where blocker_id = $1
           union
           select blocker_id from blocks where blocked_id = $1
         )
       )
     order by n.created_at desc
     limit 50`,
    [userId],
  );
  return rows.map((row) => {
    const href = String(row.href).startsWith("/") && !String(row.href).startsWith("//") ? String(row.href) : "/notifications";
    return {
      id: String(row.id),
      kind: String(row.kind),
      href,
      mobileHref: mobileNotificationHref(href, row.recipe_slug ? String(row.recipe_slug) : null, row.username ? String(row.username) : null),
      message: String(row.message),
      createdAt: asIso(row.created_at),
      read: row.read_at != null,
      username: row.username ? String(row.username) : null,
      displayName: row.display_name ? String(row.display_name) : null,
      hue: row.hue == null ? null : asNum(row.hue),
      avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
      image: row.image ? String(row.image) : null,
    };
  });
}

function mobileNotificationHref(href: string, recipeSlug: string | null, username: string | null) {
  if (href.startsWith("/recipes/")) return `/recipe/${href.slice("/recipes/".length)}`;
  if (href.startsWith("/u/")) return `/user/${href.slice("/u/".length)}`;
  if (href.startsWith("/messages/")) return href;
  if (href.startsWith("/p/") && recipeSlug) return `/recipe/${recipeSlug}`;
  if (href.startsWith("/p/") && username) return `/user/${username}`;
  return "/notifications";
}

export async function getChallenge(viewer: SessionUser | null) {
  await prepareDb();
  const viewerId = viewer?.id ?? "";
  const challenge = await one<Record<string, unknown>>(
    `select * from challenges where is_current order by starts_at desc limit 1`,
  );
  if (!challenge) return null;
  const id = String(challenge.id);
  const entries = await sql<Record<string, unknown>>(
    `select e.id, e.user_id, e.created_at,
        u.username, u.display_name, u.hue, u.neighborhood,
        coalesce(r.title, pr.title, 'A dish') as title,
        coalesce(r.cover_url, p.photo_url) as image,
        coalesce(r.image_alt, p.image_alt, 'Challenge dish') as image_alt,
        coalesce(p.notes, '') as notes,
        coalesce(r.slug, pr.slug) as recipe_slug,
        p.id as post_id,
        (select count(*)::int from challenge_votes v where v.entry_id = e.id) as votes,
        exists(select 1 from challenge_votes v where v.entry_id = e.id and v.user_id = $1) as voted
     from challenge_entries e
     join users u on u.id = e.user_id
     left join recipes r on r.id = e.recipe_id
     left join posts p on p.id = e.post_id
     left join recipes pr on pr.id = p.recipe_id
     where e.challenge_id = $2 and ${notBlocked("u.id")}
     order by votes desc, e.created_at desc`,
    [viewerId, id],
  );
  let mine: Submittable[] = [];
  if (viewer) {
    const [recipes, posts] = await Promise.all([
      sql<Record<string, unknown>>(
        `select id, title, cover_url as image from recipes r
         where author_id = $1
           and not exists (
             select 1 from challenge_entries e where e.challenge_id = $2 and e.recipe_id = r.id
           )
         order by created_at desc limit 20`,
        [viewer.id, id],
      ),
      sql<Record<string, unknown>>(
        `select p.id, coalesce(r.title, 'A dish') as title, p.photo_url as image
         from posts p left join recipes r on r.id = p.recipe_id
         where p.author_id = $1
           and not exists (
             select 1 from challenge_entries e where e.challenge_id = $2 and e.post_id = p.id
           )
         order by p.created_at desc limit 20`,
        [viewer.id, id],
      ),
    ]);
    mine = [
      ...recipes.map((item) => ({
        kind: "recipe" as const,
        id: String(item.id),
        title: String(item.title),
        image: String(item.image),
      })),
      ...posts.map((item) => ({
        kind: "post" as const,
        id: String(item.id),
        title: String(item.title),
        image: String(item.image),
      })),
    ];
  }
  const ends = asIso(challenge.ends_at);
  return {
    id,
    title: String(challenge.title),
    ingredient: String(challenge.ingredient),
    description: String(challenge.description),
    startsAt: asIso(challenge.starts_at),
    endsAt: ends,
    open: new Date(ends).getTime() > Date.now(),
    entries: entries.map(
      (entry): ChallengeEntry => ({
        id: String(entry.id),
        title: String(entry.title),
        image: String(entry.image),
        imageAlt: String(entry.image_alt),
        notes: String(entry.notes ?? ""),
        href: entry.post_id ? `/p/${entry.post_id}` : `/recipes/${entry.recipe_slug}`,
        votes: asNum(entry.votes),
        voted: asFlag(entry.voted),
        mine: viewer?.id === String(entry.user_id),
        username: String(entry.username),
        displayName: String(entry.display_name),
        hue: asNum(entry.hue),
        neighborhood: String(entry.neighborhood ?? "").trim(),
      }),
    ),
    mine,
  };
}

export async function listRecipeChoices() {
  await prepareDb();
  const rows = await sql<Record<string, unknown>>(
    `select r.id, r.slug, r.title, u.display_name
     from recipes r join users u on u.id = r.author_id
     where ${recipeIsPublic("r")}
     order by r.created_at desc
     limit 80`,
  );
  return rows.map((row) => ({
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title),
    author: String(row.display_name),
  }));
}

export async function getBlocked(userId: string) {
  await prepareDb();
  const rows = await sql<Record<string, unknown>>(
    `select u.username, u.display_name, u.role, u.neighborhood, u.hue, u.bio, u.avatar_url
     from blocks b join users u on u.id = b.blocked_id
     where b.blocker_id = $1
     order by b.created_at desc`,
    [userId],
  );
  return rows.map(mapPerson);
}

export async function getStories(viewerId: string): Promise<StoryCook[]> {
  await prepareDb();
  const viewer = viewerId || "";
  const rows = await sql<Record<string, unknown>>(
    `select u.username, u.display_name, u.hue, u.avatar_url, u.neighborhood,
        item.kind, item.id, item.image, item.image_alt, item.title, item.created_at, item.slug,
        s.seen_at
     from (
       select p.author_id, 'post'::text as kind, p.id, p.photo_url as image, p.image_alt,
              coalesce(r.title, 'A dish') as title, p.created_at, r.slug
       from posts p left join recipes r on r.id = p.recipe_id
       union all
       select r.author_id, 'recipe'::text, r.id, r.cover_url, r.image_alt, r.title, r.created_at, r.slug
       from recipes r
       where ${recipeIsPublic("r")}
     ) item
     join users u on u.id = item.author_id
     left join story_seen s on s.viewer_id = $1 and s.author_id = u.id
     where ${notBlocked("u.id")}
     order by item.created_at desc
     limit 48`,
    [viewer],
  );
  const cooks: StoryCook[] = [];
  for (const row of rows) {
    const username = String(row.username);
    let cook = cooks.find((item) => item.username === username);
    if (!cook) {
      if (cooks.length >= 12) continue;
      cook = {
        username,
        displayName: String(row.display_name),
        hue: asNum(row.hue),
        avatarUrl: String(row.avatar_url ?? ""),
        neighborhood: String(row.neighborhood ?? "").trim(),
        seen: false,
        slides: [],
      };
      cooks.push(cook);
    }
    if (cook.slides.length >= 3) continue;
    const created = new Date(asIso(row.created_at)).getTime();
    const seenAt = row.seen_at ? new Date(asIso(row.seen_at)).getTime() : 0;
    if (cook.slides.length === 0) cook.seen = seenAt >= created;
    const kind = row.kind === "recipe" ? "recipe" : "post";
    const slug = row.slug ? String(row.slug) : null;
    cook.slides.push({
      id: String(row.id),
      kind,
      image: String(row.image),
      imageAlt: String(row.image_alt),
      title: String(row.title),
      href: kind === "recipe" ? `/recipes/${slug}` : `/p/${row.id}`,
      recipeSlug: slug,
    });
  }
  cooks.sort((a, b) => Number(a.seen) - Number(b.seen));
  return cooks;
}

export async function getRail(viewerId: string): Promise<Rail> {
  await prepareDb();
  const viewer = viewerId || "";
  const [podium, remixes, challenge] = await Promise.all([
    sql<Record<string, unknown>>(
      `select u.username,
          coalesce(r.title, pr.title, 'A dish') as title,
          coalesce(r.cover_url, p.photo_url) as image,
          coalesce(r.slug, pr.slug) as recipe_slug,
          p.id as post_id,
          (select count(*)::int from challenge_votes v where v.entry_id = e.id) as votes
       from challenge_entries e
       join challenges c on c.id = e.challenge_id and c.is_current
       join users u on u.id = e.user_id
       left join recipes r on r.id = e.recipe_id
       left join posts p on p.id = e.post_id
       left join recipes pr on pr.id = p.recipe_id
       where ${notBlocked("u.id")}
       order by votes desc, e.created_at desc
       limit 3`,
      [viewer],
    ),
    sql<Record<string, unknown>>(
      `select r.slug, r.title, r.cover_url as image, u.username
       from recipes r join users u on u.id = r.author_id
       where r.forked_from_id is not null and ${recipeIsPublic("r")} and ${notBlocked("u.id")}
       order by r.created_at desc
       limit 4`,
      [viewer],
    ),
    one<{ ends_at: unknown }>(`select ends_at from challenges where is_current order by starts_at desc limit 1`),
  ]);
  return {
    podium: podium.map((row) => ({
      title: String(row.title),
      image: String(row.image),
      votes: asNum(row.votes),
      username: String(row.username),
      href: row.post_id ? `/p/${row.post_id}` : `/recipes/${row.recipe_slug}`,
    })),
    remixes: remixes.map((row) => ({
      slug: String(row.slug),
      title: String(row.title),
      image: String(row.image),
      username: String(row.username),
    })),
    endsAt: challenge?.ends_at ? asIso(challenge.ends_at) : null,
  };
}

function clipOf(videoUrl: string, kind: "image" | "video", focalX?: unknown, focalY?: unknown): StepClip {
  const url = mediaKey(videoUrl);
  return {
    videoUrl: bustMedia(url),
    posterUrl: kind === "video" ? posterPath(url) || null : null,
    kind,
    focalX: clampFocal(focalX),
    focalY: clampFocal(focalY),
  };
}
