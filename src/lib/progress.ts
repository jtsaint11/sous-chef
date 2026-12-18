import { one, sql } from "./db";
import { prepareDb } from "./auth";
import { asNum } from "./format";
import type { Kitchen } from "./types";

const ZONE = "America/New_York";

function nyKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

function prevKey(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

export function streakFrom(dates: string[]) {
  const unique = [...new Set(dates)].sort((a, b) => (a < b ? 1 : -1));
  if (!unique.length) return 0;
  const today = nyKey(new Date());
  const yesterday = prevKey(today);
  if (unique[0] !== today && unique[0] !== yesterday) return 0;
  let streak = 1;
  let cursor = unique[0];
  for (const day of unique.slice(1)) {
    const expected = prevKey(cursor);
    if (day !== expected) break;
    streak += 1;
    cursor = day;
  }
  return streak;
}

export async function getKitchen(userId: string): Promise<Kitchen> {
  await prepareDb();
  const [points, days, counts, hours] = await Promise.all([
    one<{ n: number }>(`select coalesce(sum(points), 0)::int as n from xp_events where user_id = $1`, [userId]),
    sql<{ d: string }>(
      `select distinct to_char(created_at at time zone '${ZONE}', 'YYYY-MM-DD') as d
       from xp_events where user_id = $1`,
      [userId],
    ),
    one<{ recipes: number; posts: number; forks: number; citrus: number }>(
      `select
         (select count(*)::int from recipes where author_id = $1) as recipes,
         (select count(*)::int from posts where author_id = $1) as posts,
         (select count(*)::int from recipes where author_id = $1 and forked_from_id is not null) as forks,
         (select count(*)::int from challenge_entries where user_id = $1) as citrus`,
      [userId],
    ),
    one<{ n: number }>(
      `select count(*)::int as n from xp_events
       where user_id = $1
         and extract(hour from created_at at time zone '${ZONE}') >= 21`,
      [userId],
    ),
  ]);
  const xp = asNum(points?.n);
  const level = Math.floor(xp / 100) + 1;
  const recipes = asNum(counts?.recipes);
  const posts = asNum(counts?.posts);
  return {
    xp,
    level,
    into: xp % 100,
    streak: streakFrom(days.map((row) => String(row.d))),
    badges: [
      { id: "citrus", name: "Citrus Champion", hint: "Enter the weekly challenge", earned: asNum(counts?.citrus) > 0 },
      { id: "remix", name: "Remix Master", hint: "Publish a remix", earned: asNum(counts?.forks) > 0 },
      { id: "regular", name: "Kitchen Regular", hint: "Share two recipes or plates", earned: recipes + posts >= 2 },
      { id: "night", name: "Night Owl Cook", hint: "Cook after 9pm", earned: asNum(hours?.n) > 0 },
    ],
  };
}

export async function awardXp(userId: string, kind: string, points: number, dedupe: string, celebrate = false) {
  const today = await one(
    `select 1 as ok from xp_events
     where user_id = $1
       and to_char(created_at at time zone '${ZONE}', 'YYYY-MM-DD') = to_char(now() at time zone '${ZONE}', 'YYYY-MM-DD')`,
    [userId],
  );
  const inserted = await sql(
    `insert into xp_events (id, user_id, kind, points, dedupe_key)
     values ($1,$2,$3,$4,$5)
     on conflict (user_id, dedupe_key) do nothing
     returning points`,
    [crypto.randomUUID(), userId, kind, points, dedupe],
  );
  if (!inserted.length) return {};
  const kitchen = await getKitchen(userId);
  const extended = !today;
  return {
    xp: points,
    streak: kitchen.streak,
    level: kitchen.level,
    celebrate,
    message: extended ? `+${points} XP · Streak extended` : `+${points} XP`,
  };
}
