import { sql } from "./db";
import { asFlag, asNum } from "./format";
import { pepperPhoneHashes } from "./phone-pepper";

export type FriendProfile = {
  id: string;
  name: string;
  handle: string;
  avatar_url: string;
  recipe_count: number;
  is_following: boolean;
};

export async function suggestedFriends(userId: string) {
  const rows = await sql<Record<string, unknown>>(
    `select u.id, u.display_name, u.username, u.avatar_url,
            (select count(*)::int from recipes r where r.author_id = u.id and coalesce(r.visibility, 'public') = 'public' and coalesce(r.hidden, false) = false) as recipe_count,
            exists(select 1 from follows f where f.follower_id = $1 and f.following_id = u.id) as is_following
     from users u
     where u.id <> $1
     order by recipe_count desc, u.created_at desc
     limit 10`,
    [userId],
  );
  return rows.map(mapFriend);
}

export async function matchContactHashes(userId: string, hashes: string[]) {
  if (!hashes.length) return [];
  const peppered = await pepperPhoneHashes(hashes);
  const rows = await sql<Record<string, unknown>>(
    `select u.id, u.display_name, u.username, u.avatar_url,
            (select count(*)::int from recipes r where r.author_id = u.id and coalesce(r.visibility, 'public') = 'public' and coalesce(r.hidden, false) = false) as recipe_count,
            exists(select 1 from follows f where f.follower_id = $1 and f.following_id = u.id) as is_following
     from users u
     where u.id <> $1 and u.phone_hash = any($2::text[])
     order by u.display_name asc
     limit 100`,
    [userId, peppered],
  );
  return rows.map(mapFriend);
}

export function cleanHashes(value: unknown) {
  if (!Array.isArray(value)) return [];
  const hashes: string[] = [];
  for (const item of value.slice(0, 2000)) {
    if (typeof item !== "string") continue;
    const hash = item.trim().toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(hash) || hashes.includes(hash)) continue;
    hashes.push(hash);
  }
  return hashes;
}

function mapFriend(row: Record<string, unknown>): FriendProfile {
  return {
    id: String(row.id),
    name: String(row.display_name),
    handle: String(row.username),
    avatar_url: String(row.avatar_url ?? ""),
    recipe_count: asNum(row.recipe_count),
    is_following: asFlag(row.is_following),
  };
}
