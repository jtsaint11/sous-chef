import { one, sql } from "./db";
import { asFlag, asIso, asNum } from "./format";
import type { Signals } from "./rank";
import { cleanMediaUrl, looksLikeVideo } from "./media-url";
import type { Slide } from "./types";

export async function attachGallery<T extends { kind: "post" | "recipe"; id: string; image: string; imageAlt: string }>(items: T[]) {
  if (!items.length) return items.map((item) => ({ ...item, media: fallback(item) }));
  const ids = items.map((item) => item.id);
  const rows = await sql<Record<string, unknown>>(
    `select target_type, target_id, position, url, kind, alt
     from gallery
     where target_id = any($1::text[])
       and target_type in ('post', 'recipe')
     order by target_type, position`,
    [ids],
  );
  const grouped = new Map<string, Slide[]>();
  for (const row of rows) {
    const key = `${row.target_type}:${row.target_id}`;
    const list = grouped.get(key) ?? [];
    const url = cleanMediaUrl(String(row.url));
    list.push({
      url,
      kind: row.kind === "video" || looksLikeVideo(url) ? "video" : "image",
      alt: String(row.alt ?? ""),
    });
    grouped.set(key, list);
  }
  const resolved = items.map((item) => ({
    ...item,
    media: grouped.get(`${item.kind}:${item.id}`) ?? fallback(item),
  }));
  return markVideoMedia(resolved);
}

function fallback(item: { image: string; imageAlt: string }): Slide[] {
  if (!item.image) return [];
  const url = cleanMediaUrl(item.image);
  return [{ url, kind: looksLikeVideo(url) ? "video" : "image", alt: item.imageAlt }];
}

async function markVideoMedia<T extends { media: Slide[] }>(items: T[]) {
  const ids = [
    ...new Set(
      items.flatMap((item) =>
        item.media
          .map((slide) => /^\/api\/media\/(med_[a-f0-9]{32})$/.exec(slide.url)?.[1] ?? "")
          .filter(Boolean),
      ),
    ),
  ];
  if (!ids.length) return items;
  const rows = await sql<{ id: string; mime: string }>(`select id, mime from media where id = any($1::text[])`, [ids]);
  const videos = new Set(rows.filter((row) => row.mime.startsWith("video/")).map((row) => row.id));
  return items.map((item) => ({
    ...item,
    media: item.media.map((slide) => {
      const id = /^\/api\/media\/(med_[a-f0-9]{32})$/.exec(slide.url)?.[1];
      return id && videos.has(id) ? { ...slide, kind: "video" as const } : slide;
    }),
  }));
}

export async function loadSignals(viewerId: string): Promise<Signals> {
  const [tags, cooks, seen] = await Promise.all([
    sql<{ tag: string; w: number }>(
      `select tag, sum(w)::float as w from (
         select rt.tag, 3::float as w
         from likes l
         join recipe_tags rt on rt.recipe_id = case
           when l.target_type = 'recipe' then l.target_id
           else (select recipe_id from posts p where p.id = l.target_id)
         end
         where l.user_id = $1
         union all
         select rt.tag, 4::float
         from bookmarks b
         join recipe_tags rt on rt.recipe_id = case
           when b.target_type = 'recipe' then b.target_id
           else (select recipe_id from posts p where p.id = b.target_id)
         end
         where b.user_id = $1
         union all
         select rt.tag, 1.4::float
         from views v
         join recipe_tags rt on rt.recipe_id = case
           when v.target_type = 'recipe' then v.target_id
           else (select recipe_id from posts p where p.id = v.target_id)
         end
         where v.user_id = $1 and v.created_at > now() - interval '21 days'
         union all
         select rt.tag, 2.5::float
         from recipes r
         join recipe_tags rt on rt.recipe_id = r.id
         where r.author_id = $1
       ) weights
       where tag is not null
       group by tag`,
      [viewerId],
    ),
    sql<{ username: string; w: number }>(
      `select username, sum(w)::float as w from (
         select u.username, 6::float as w
         from follows f join users u on u.id = f.following_id
         where f.follower_id = $1
         union all
         select u.username, 2::float
         from likes l
         join posts p on l.target_type = 'post' and p.id = l.target_id
         join users u on u.id = p.author_id
         where l.user_id = $1
         union all
         select u.username, 2::float
         from likes l
         join recipes r on l.target_type = 'recipe' and r.id = l.target_id
         join users u on u.id = r.author_id
         where l.user_id = $1
         union all
         select u.username, 2.4::float
         from bookmarks b
         join posts p on b.target_type = 'post' and p.id = b.target_id
         join users u on u.id = p.author_id
         where b.user_id = $1
         union all
         select u.username, 1::float
         from comments c
         join posts p on c.target_type = 'post' and p.id = c.target_id
         join users u on u.id = p.author_id
         where c.author_id = $1
       ) weights
       group by username`,
      [viewerId],
    ),
    sql<{ key: string }>(
      `select target_type || ':' || target_id as key
       from views
       where user_id = $1 and created_at > now() - interval '7 days'`,
      [viewerId],
    ),
  ]);
  return {
    tags: new Map(tags.map((row) => [row.tag, asNum(row.w)])),
    cooks: new Map(cooks.map((row) => [row.username, asNum(row.w)])),
    seen: new Set(seen.map((row) => row.key)),
  };
}

export type SavedItem = {
  kind: "post" | "recipe";
  id: string;
  title: string;
  image: string;
  video: boolean;
  href: string;
  slug: string;
  minutes: number;
  tags: string[];
  note: string;
  username: string;
  displayName: string;
  hue: number;
  avatarUrl: string;
};

export type CollectionCard = {
  id: string;
  name: string;
  count: number;
  covers: string[];
};

export async function listCollections(userId: string): Promise<CollectionCard[]> {
  const rows = await sql<Record<string, unknown>>(
    `select c.id, c.name,
        (select count(*)::int from collection_items i where i.collection_id = c.id) as n
     from collections c
     where c.user_id = $1
     order by c.created_at`,
    [userId],
  );
  const cards: CollectionCard[] = [];
  for (const row of rows) {
    const covers = await sql<{ url: string }>(
      `select coalesce(g.url, case when i.target_type = 'recipe' then r.cover_url else p.photo_url end) as url
       from collection_items i
       left join recipes r on i.target_type = 'recipe' and r.id = i.target_id
       left join posts p on i.target_type = 'post' and p.id = i.target_id
       left join lateral (
         select url from gallery g
         where g.target_type = i.target_type and g.target_id = i.target_id and g.kind = 'image'
         order by g.position limit 1
       ) g on true
       where i.collection_id = $1
       order by i.created_at
       limit 4`,
      [row.id],
    );
    cards.push({
      id: String(row.id),
      name: String(row.name),
      count: asNum(row.n),
      covers: covers.map((cover) => cover.url).filter(Boolean),
    });
  }
  return cards;
}

export type OwnRecipe = {
  id: string;
  slug: string;
  title: string;
  image: string;
  imageAlt: string;
  video: boolean;
};

export async function listOwnRecipes(userId: string): Promise<OwnRecipe[]> {
  const rows = await sql<Record<string, unknown>>(
    `select id, slug, title, cover_url, image_alt,
        (
          exists (
            select 1 from gallery g
            where g.target_type = 'recipe' and g.target_id = recipes.id and g.position = 1 and g.kind = 'video'
          )
          or cover_url ~* '\\.(mp4|mov|m4v|webm|3gp)$'
        ) as cover_video
     from recipes
     where author_id = $1
     order by created_at desc`,
    [userId],
  );
  return rows.map((row) => ({
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title),
    image: String(row.cover_url),
    imageAlt: String(row.image_alt),
    video: asFlag(row.cover_video),
  }));
}

export async function listSaved(userId: string, collectionId?: string): Promise<SavedItem[]> {
  const rows = collectionId
    ? await sql<Record<string, unknown>>(
        `select i.target_type as kind, i.target_id as id, i.note,
            case when i.target_type = 'recipe' then r.title else coalesce(pr.title, 'A dish') end as title,
            case when i.target_type = 'recipe' then r.cover_url else p.photo_url end as image,
            (
              case
                when r.id is not null then (
                  exists (select 1 from gallery g where g.target_type = 'recipe' and g.target_id = r.id and g.position = 1 and g.kind = 'video')
                  or r.cover_url ~* '\\.(mp4|mov|m4v|webm|3gp)$'
                )
                else (
                  exists (select 1 from gallery g where g.target_type = 'post' and g.target_id = p.id and g.position = 1 and g.kind = 'video')
                  or coalesce(p.photo_url, '') ~* '\\.(mp4|mov|m4v|webm|3gp)$'
                )
              end
            ) as cover_video,
            case when i.target_type = 'recipe' then '/recipes/' || r.slug else '/p/' || p.id end as href,
            coalesce(r.slug, pr.slug, '') as slug,
            coalesce(r.prep_minutes + r.cook_minutes, pr.prep_minutes + pr.cook_minutes, 0) as minutes,
            coalesce((select string_agg(t.tag, ',' order by t.tag) from recipe_tags t where t.recipe_id = coalesce(r.id, p.recipe_id)), '') as tags,
            u.username, u.display_name, u.hue, u.avatar_url
         from collection_items i
         join collections c on c.id = i.collection_id and c.user_id = $1
         left join recipes r on i.target_type = 'recipe' and r.id = i.target_id
         left join posts p on i.target_type = 'post' and p.id = i.target_id
         left join recipes pr on pr.id = p.recipe_id
         left join users u on u.id = coalesce(r.author_id, p.author_id)
         where i.collection_id = $2
         order by i.created_at desc`,
        [userId, collectionId],
      )
    : await sql<Record<string, unknown>>(
        `select b.target_type as kind, b.target_id as id, '' as note,
            case when b.target_type = 'recipe' then r.title else coalesce(pr.title, 'A dish') end as title,
            case when b.target_type = 'recipe' then r.cover_url else p.photo_url end as image,
            (
              case
                when r.id is not null then (
                  exists (select 1 from gallery g where g.target_type = 'recipe' and g.target_id = r.id and g.position = 1 and g.kind = 'video')
                  or r.cover_url ~* '\\.(mp4|mov|m4v|webm|3gp)$'
                )
                else (
                  exists (select 1 from gallery g where g.target_type = 'post' and g.target_id = p.id and g.position = 1 and g.kind = 'video')
                  or coalesce(p.photo_url, '') ~* '\\.(mp4|mov|m4v|webm|3gp)$'
                )
              end
            ) as cover_video,
            case when b.target_type = 'recipe' then '/recipes/' || r.slug else '/p/' || p.id end as href,
            coalesce(r.slug, pr.slug, '') as slug,
            coalesce(r.prep_minutes + r.cook_minutes, pr.prep_minutes + pr.cook_minutes, 0) as minutes,
            coalesce((select string_agg(t.tag, ',' order by t.tag) from recipe_tags t where t.recipe_id = coalesce(r.id, p.recipe_id)), '') as tags,
            u.username, u.display_name, u.hue, u.avatar_url
         from bookmarks b
         left join recipes r on b.target_type = 'recipe' and r.id = b.target_id
         left join posts p on b.target_type = 'post' and p.id = b.target_id
         left join recipes pr on pr.id = p.recipe_id
         left join users u on u.id = coalesce(r.author_id, p.author_id)
         where b.user_id = $1
         order by b.created_at desc`,
        [userId],
      );
  return rows.map(mapSaved);
}

function mapSaved(row: Record<string, unknown>): SavedItem {
  return {
    kind: row.kind === "recipe" ? "recipe" : "post",
    id: String(row.id),
    title: String(row.title ?? "A dish"),
    image: String(row.image ?? ""),
    video: asFlag(row.cover_video),
    href: String(row.href ?? "/"),
    slug: String(row.slug ?? ""),
    minutes: asNum(row.minutes),
    tags: String(row.tags ?? "")
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean),
    note: String(row.note ?? ""),
    username: String(row.username ?? ""),
    displayName: String(row.display_name ?? ""),
    hue: asNum(row.hue),
    avatarUrl: String(row.avatar_url ?? ""),
  };
}

export async function collectionName(userId: string, id: string) {
  const row = await one<{ name: string }>(`select name from collections where id = $1 and user_id = $2`, [id, userId]);
  return row?.name ?? null;
}

export async function listCooks(viewerId: string) {
  return sql<{ username: string; display_name: string; hue: number; avatar_url: string; bio: string }>(
    `select username, display_name, hue, avatar_url, bio
     from users
     where id <> $1
       and id not in (
         select blocked_id from blocks where blocker_id = $1
         union
         select blocker_id from blocks where blocked_id = $1
       )
     order by display_name
     limit 40`,
    [viewerId],
  );
}

export type MessagePerson = {
  username: string;
  displayName: string;
  hue: number;
  avatarUrl: string;
  bio: string;
};

export async function listMessagePeople(viewerId: string): Promise<{ source: "following" | "suggested"; people: MessagePerson[] }> {
  const following = await sql<Record<string, unknown>>(
    `select u.username, u.display_name, u.hue, u.avatar_url, u.bio
     from follows f join users u on u.id = f.following_id
     where f.follower_id = $1
       and u.id not in (
         select blocked_id from blocks where blocker_id = $1
         union
         select blocker_id from blocks where blocked_id = $1
       )
     order by f.created_at desc
     limit 12`,
    [viewerId],
  );
  if (following.length) {
    return { source: "following", people: following.map(mapMessagePerson) };
  }
  const suggested = await sql<Record<string, unknown>>(
    `select u.username, u.display_name, u.hue, u.avatar_url, u.bio
     from users u
     where u.id <> $1
       and u.id not in (
         select blocked_id from blocks where blocker_id = $1
         union
         select blocker_id from blocks where blocked_id = $1
       )
     order by (select count(*) from follows f where f.following_id = u.id) desc, u.display_name
     limit 8`,
    [viewerId],
  );
  return { source: "suggested", people: suggested.map(mapMessagePerson) };
}

export async function findConversation(userId: string, username: string) {
  const other = await one<{ id: string }>(`select id from users where username = $1`, [username]);
  if (!other || other.id === userId) return null;
  const existing = await one<{ id: string }>(
    `select c.id from conversations c
     join conversation_members a on a.conversation_id = c.id and a.user_id = $1
     join conversation_members b on b.conversation_id = c.id and b.user_id = $2
     where (select count(*) from conversation_members m where m.conversation_id = c.id) = 2
     limit 1`,
    [userId, other.id],
  );
  return existing?.id ?? null;
}

export async function getMessagePerson(username: string) {
  const row = await one<Record<string, unknown>>(
    `select username, display_name, hue, avatar_url, bio from users where username = $1`,
    [username],
  );
  return row ? mapMessagePerson(row) : null;
}

function mapMessagePerson(row: Record<string, unknown>): MessagePerson {
  return {
    username: String(row.username),
    displayName: String(row.display_name),
    hue: asNum(row.hue),
    avatarUrl: String(row.avatar_url ?? ""),
    bio: String(row.bio ?? ""),
  };
}

export async function listCollectionsFor(userId: string, targetType: string, targetId: string) {
  const rows = await sql<Record<string, unknown>>(
    `select c.id, c.name,
        exists(
          select 1 from collection_items i
          where i.collection_id = c.id and i.target_type = $2 and i.target_id = $3
        ) as checked
     from collections c
     where c.user_id = $1
     order by c.name`,
    [userId, targetType, targetId],
  );
  return rows.map((row) => ({ id: String(row.id), name: String(row.name), checked: asFlag(row.checked) }));
}

export type ThreadPreview = {
  id: string;
  username: string;
  displayName: string;
  hue: number;
  avatarUrl: string;
  snippet: string;
  createdAt: string;
  unread: boolean;
  lastMine: boolean;
};

export async function listThreads(userId: string): Promise<ThreadPreview[]> {
  const rows = await sql<Record<string, unknown>>(
    `select c.id, u.username, u.display_name, u.hue, u.avatar_url, c.updated_at,
        m.body, m.share_type, m.sender_id,
        (m.created_at > coalesce(me.last_read_at, 'epoch') and m.sender_id <> $1) as unread
     from conversation_members me
     join conversations c on c.id = me.conversation_id
     join conversation_members other on other.conversation_id = c.id and other.user_id <> $1
     join users u on u.id = other.user_id
     left join lateral (
       select body, share_type, created_at, sender_id
       from messages
       where conversation_id = c.id
       order by created_at desc
       limit 1
     ) m on true
     where me.user_id = $1
     order by c.updated_at desc`,
    [userId],
  );
  return rows.map((row) => ({
    id: String(row.id),
    username: String(row.username),
    displayName: String(row.display_name),
    hue: asNum(row.hue),
    avatarUrl: String(row.avatar_url ?? ""),
    snippet: row.share_type ? "Shared a recipe" : String(row.body ?? ""),
    createdAt: asIso(row.updated_at),
    unread: asFlag(row.unread),
    lastMine: String(row.sender_id ?? "") === userId,
  }));
}

export async function unreadMessages(userId: string) {
  const row = await one<{ n: number }>(
    `select count(*)::int as n
     from conversation_members me
     join lateral (
       select sender_id, created_at from messages
       where conversation_id = me.conversation_id
       order by created_at desc limit 1
     ) m on true
     where me.user_id = $1
       and m.sender_id <> $1
       and m.created_at > coalesce(me.last_read_at, 'epoch')`,
    [userId],
  );
  return asNum(row?.n);
}

export type ChatMessage = {
  id: string;
  body: string;
  mine: boolean;
  createdAt: string;
  share: { type: "post" | "recipe"; id: string; title: string; image: string; href: string; minutes: number; author: string } | null;
};

export async function getThread(userId: string, conversationId: string) {
  const member = await one(
    `select 1 as ok from conversation_members where conversation_id = $1 and user_id = $2`,
    [conversationId, userId],
  );
  if (!member) return null;
  const other = await one<Record<string, unknown>>(
    `select u.username, u.display_name, u.hue, u.avatar_url, u.bio
     from conversation_members m join users u on u.id = m.user_id
     where m.conversation_id = $1 and m.user_id <> $2`,
    [conversationId, userId],
  );
  if (!other) return null;
  const messages = await loadMessages(userId, conversationId);
  return {
    id: conversationId,
    username: String(other.username),
    displayName: String(other.display_name),
    hue: asNum(other.hue),
    avatarUrl: String(other.avatar_url ?? ""),
    bio: String(other.bio ?? ""),
    messages,
  };
}

export async function loadMessages(userId: string, conversationId: string, after = "") {
  const rows = await sql<Record<string, unknown>>(
    `select m.id, m.body, m.sender_id, m.created_at, m.share_type, m.share_id,
        case
          when m.share_type = 'recipe' then r.title
          when m.share_type = 'post' then coalesce(pr.title, 'A dish')
        end as share_title,
        case
          when m.share_type = 'recipe' then r.cover_url
          when m.share_type = 'post' then p.photo_url
        end as share_image,
        case
          when m.share_type = 'recipe' then '/recipes/' || r.slug
          when m.share_type = 'post' then '/p/' || p.id
        end as share_href,
        coalesce(r.prep_minutes + r.cook_minutes, pr.prep_minutes + pr.cook_minutes, 0) as share_minutes,
        su.display_name as share_author
     from messages m
     left join recipes r on m.share_type = 'recipe' and r.id = m.share_id
     left join posts p on m.share_type = 'post' and p.id = m.share_id
     left join recipes pr on pr.id = p.recipe_id
     left join users su on su.id = coalesce(r.author_id, p.author_id)
     where m.conversation_id = $1
       and ($2::timestamptz is null or m.created_at > $2::timestamptz)
     order by m.created_at`,
    [conversationId, after || null],
  );
  return rows.map((row) => mapMessage(row, userId));
}

function mapMessage(row: Record<string, unknown>, userId: string): ChatMessage {
  const type = row.share_type === "recipe" || row.share_type === "post" ? row.share_type : null;
  return {
    id: String(row.id),
    body: String(row.body ?? ""),
    mine: String(row.sender_id) === userId,
    createdAt: asIso(row.created_at),
    share:
      type && row.share_href
        ? {
            type,
            id: String(row.share_id),
            title: String(row.share_title ?? "A dish"),
            image: String(row.share_image ?? ""),
            href: String(row.share_href),
            minutes: asNum(row.share_minutes),
            author: String(row.share_author ?? ""),
          }
        : null,
  };
}
