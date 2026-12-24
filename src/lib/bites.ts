import { randomBytes } from "node:crypto";
import { prepareDb } from "./auth";
import { one, sql } from "./db";
import { asFlag, asIso, asNum } from "./format";
import { HttpError } from "./http";
import { posterPath } from "./media-url";
import type { SessionUser } from "./types";

export type BiteItem = {
  id: string;
  mediaUrl: string;
  kind: "image" | "video";
  posterUrl: string | null;
  caption: string;
  recipeSlug: string | null;
  createdAt: string;
  expiresAt: string;
  seen: boolean;
};

export type BiteGroup = {
  authorId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  hue: number;
  hasUnseen: boolean;
  isSelf: boolean;
  bites: BiteItem[];
};

export type BiteTray = {
  groups: BiteGroup[];
  me: { username: string; displayName: string; avatarUrl: string; hue: number } | null;
  myRecipes: { slug: string; title: string }[];
};

const CAPTION_MAX = 140;

export async function getBiteTray(viewer: SessionUser | null): Promise<BiteTray> {
  await prepareDb();
  await refreshSeedBites();
  const viewerId = viewer?.id ?? "";
  const rows = await sql<Record<string, unknown>>(
    `select b.id, b.media_url, b.kind, b.poster_url, b.caption, b.recipe_slug, b.created_at, b.expires_at,
            u.id as author_id, u.username, u.display_name, u.avatar_url, u.hue,
            exists(select 1 from bite_views v where v.viewer_id = $1 and v.bite_id = b.id) as seen,
            exists(select 1 from follows f where f.follower_id = $1 and f.following_id = u.id) as followed
     from bites b
     join users u on u.id = b.author_id
     where b.expires_at > now()
       and ($1 = '' or u.id not in (
         select blocked_id from blocks where blocker_id = $1
         union
         select blocker_id from blocks where blocked_id = $1
       ))
     order by b.created_at asc`,
    [viewerId],
  );

  const groups = new Map<string, BiteGroup & { followed: boolean; latest: number }>();
  for (const row of rows) {
    const authorId = String(row.author_id);
    let group = groups.get(authorId);
    if (!group) {
      group = {
        authorId,
        username: String(row.username),
        displayName: String(row.display_name),
        avatarUrl: String(row.avatar_url ?? ""),
        hue: asNum(row.hue),
        hasUnseen: false,
        isSelf: Boolean(viewer && authorId === viewer.id),
        bites: [],
        followed: asFlag(row.followed),
        latest: 0,
      };
      groups.set(authorId, group);
    }
    const seen = viewer ? asFlag(row.seen) : false;
    const createdAt = asIso(row.created_at);
    group.latest = Math.max(group.latest, new Date(createdAt).getTime());
    if (!seen) group.hasUnseen = true;
    group.bites.push({
      id: String(row.id),
      mediaUrl: String(row.media_url),
      kind: row.kind === "video" ? "video" : "image",
      posterUrl: row.poster_url ? String(row.poster_url) : posterPath(String(row.media_url)) || null,
      caption: String(row.caption ?? ""),
      recipeSlug: row.recipe_slug ? String(row.recipe_slug) : null,
      createdAt,
      expiresAt: asIso(row.expires_at),
      seen,
    });
  }

  const ordered = [...groups.values()].sort((a, b) => {
    if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
    const aRank = a.hasUnseen ? (a.followed ? 0 : 1) : 2;
    const bRank = b.hasUnseen ? (b.followed ? 0 : 1) : 2;
    if (aRank !== bRank) return aRank - bRank;
    return b.latest - a.latest;
  });
  const trayGroups: BiteGroup[] = ordered.map((group) => ({
    authorId: group.authorId,
    username: group.username,
    displayName: group.displayName,
    avatarUrl: group.avatarUrl,
    hue: group.hue,
    hasUnseen: group.hasUnseen,
    isSelf: group.isSelf,
    bites: group.bites,
  }));

  const myRecipes = viewer
    ? (
        await sql<{ slug: string; title: string }>(
          `select slug, title from recipes where author_id = $1 order by created_at desc limit 30`,
          [viewer.id],
        )
      ).map((row) => ({ slug: String(row.slug), title: String(row.title) }))
    : [];

  return {
    groups: trayGroups,
    me: viewer
      ? { username: viewer.username, displayName: viewer.displayName, avatarUrl: viewer.avatarUrl, hue: viewer.hue }
      : null,
    myRecipes,
  };
}

export async function createBite(
  user: SessionUser,
  input: { mediaUrl?: unknown; caption?: unknown; recipeSlug?: unknown },
) {
  await prepareDb();
  const mediaUrl = typeof input.mediaUrl === "string" ? input.mediaUrl.trim() : "";
  const media = await ownedMedia(user.id, mediaUrl);
  const caption = typeof input.caption === "string" ? input.caption.trim().slice(0, CAPTION_MAX) : "";
  const recipeSlug = typeof input.recipeSlug === "string" ? input.recipeSlug.trim() : "";
  if (recipeSlug) {
    if (!/^[a-z0-9-]{1,80}$/.test(recipeSlug)) throw new HttpError(400, "That recipe link isn't valid.");
    const recipe = await one(`select id from recipes where slug = $1`, [recipeSlug]);
    if (!recipe) throw new HttpError(404, "That recipe is gone.");
  }
  const active = await one<{ n: number }>(
    `select count(*)::int as n from bites where author_id = $1 and expires_at > now()`,
    [user.id],
  );
  if (asNum(active?.n) >= 20) throw new HttpError(400, "That's enough Bites for today.");
  const id = `bite_${randomBytes(12).toString("hex")}`;
  await sql(
    `insert into bites (id, author_id, media_url, kind, poster_url, caption, recipe_slug, created_at, expires_at)
     values ($1,$2,$3,$4,$5,$6,$7,now(), now() + interval '24 hours')`,
    [id, user.id, media.url, media.kind, media.posterUrl, caption, recipeSlug || null],
  );
  return { id };
}

export async function viewBite(user: SessionUser, id: string) {
  await prepareDb();
  const bite = await activeBite(id);
  await sql(
    `insert into bite_views (viewer_id, bite_id, seen_at) values ($1,$2,now())
     on conflict (viewer_id, bite_id) do update set seen_at = now()`,
    [user.id, bite.id],
  );
  return { ok: true };
}

export async function deleteBite(user: SessionUser, id: string) {
  await prepareDb();
  const bite = await one<{ author_id: string }>(`select author_id from bites where id = $1`, [id]);
  if (!bite) throw new HttpError(404, "That Bite is gone.");
  if (bite.author_id !== user.id) throw new HttpError(403, "You can only delete your own Bite.");
  await sql(`delete from bites where id = $1`, [id]);
  return { ok: true };
}

async function refreshSeedBites() {
  await sql(
    `update bites
     set created_at = now(), expires_at = now() + interval '24 hours'
     where id like 'bite_seed_%' and expires_at <= now()`,
  );
}

async function activeBite(id: string) {
  if (!/^bite_[a-z0-9_-]{1,80}$/.test(id)) throw new HttpError(404, "That Bite is gone.");
  const bite = await one<{ id: string }>(`select id from bites where id = $1 and expires_at > now()`, [id]);
  if (!bite) throw new HttpError(404, "That Bite is gone.");
  return bite;
}

async function ownedMedia(userId: string, mediaUrl: string) {
  const match = /^\/api\/media\/(med_[a-f0-9]{32})$/.exec(mediaUrl);
  if (!match) throw new HttpError(400, "Upload a photo or short video for this Bite.");
  const row = await one<{ owner_id: string; mime: string }>(`select owner_id, mime from media where id = $1`, [match[1]]);
  if (!row || row.owner_id !== userId) throw new HttpError(400, "Upload that photo or video again.");
  const kind = row.mime.startsWith("video/") ? ("video" as const) : ("image" as const);
  return {
    url: mediaUrl,
    kind,
    posterUrl: kind === "video" ? `${mediaUrl}/poster` : null,
  };
}
