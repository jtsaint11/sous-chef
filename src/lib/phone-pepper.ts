import { createHmac, randomBytes } from "node:crypto";
import { one, sql } from "./db";

const cache = globalThis as unknown as { phonePepper?: Promise<string> };

export async function pepperPhoneHash(clientHash: string) {
  const pepper = await phonePepper();
  return `v2:${createHmac("sha256", pepper).update(clientHash).digest("hex")}`;
}

export async function pepperPhoneHashes(clientHashes: string[]) {
  const peppered: string[] = [];
  for (const hash of clientHashes) peppered.push(await pepperPhoneHash(hash));
  return peppered;
}

export async function ensurePhonePepper() {
  await sql(`create table if not exists app_keys (
    name text primary key,
    value text not null,
    created_at timestamptz not null default now()
  )`);
  const pepper = await phonePepper();
  const rows = await sql<{ id: string; phone_hash: string }>(
    `select id, phone_hash from users
     where phone_hash is not null and phone_hash <> '' and phone_hash not like 'v2:%'`,
  );
  for (const row of rows) {
    if (!/^[a-f0-9]{64}$/.test(row.phone_hash)) continue;
    const next = `v2:${createHmac("sha256", pepper).update(row.phone_hash).digest("hex")}`;
    await sql(`update users set phone_hash = $2 where id = $1 and phone_hash = $3`, [row.id, next, row.phone_hash]);
  }
}

async function phonePepper() {
  cache.phonePepper ??= loadPepper().catch((error: unknown) => {
    cache.phonePepper = undefined;
    throw error;
  });
  return cache.phonePepper;
}

async function loadPepper() {
  const existing = await one<{ value: string }>(`select value from app_keys where name = 'phone_pepper'`);
  if (existing?.value) return existing.value;
  const value = randomBytes(32).toString("hex");
  await sql(
    `insert into app_keys (name, value) values ('phone_pepper', $1)
     on conflict (name) do nothing`,
    [value],
  );
  const row = await one<{ value: string }>(`select value from app_keys where name = 'phone_pepper'`);
  if (!row?.value) throw new Error("Could not prepare phone matching.");
  return row.value;
}
