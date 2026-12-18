export type Rankable = {
  kind: "post" | "recipe";
  id: string;
  createdAt: string;
  username: string;
  displayName: string;
  tags: string[];
  likeCount: number;
  commentCount: number;
  saveCount: number;
  remixCount: number;
};

export type Signals = {
  tags: Map<string, number>;
  cooks: Map<string, number>;
  seen: Set<string>;
};

export function rankFeed<T extends Rankable>(items: T[], signals: Signals, now = Date.now()) {
  const scored = items.map((item) => {
    const ageHours = Math.max(0.25, (now - new Date(item.createdAt).getTime()) / 3_600_000);
    const fresh = Math.exp(-ageHours / 56);
    let taste = 0;
    for (const tag of item.tags) taste += signals.tags.get(tag) ?? 0;
    taste /= Math.max(1, item.tags.length);
    const creator = signals.cooks.get(item.username) ?? 0;
    const velocity =
      (item.likeCount + item.saveCount * 1.7 + item.commentCount * 1.25 + item.remixCount * 2.1) /
      Math.pow(ageHours + 2, 0.55);
    const seen = signals.seen.has(`${item.kind}:${item.id}`) ? 0.74 : 1;
    const score =
      (1.2 * Math.tanh(taste / 4) + 0.95 * Math.tanh(creator / 6) + 0.8 * Math.tanh(velocity / 3) + 0.65 * fresh) * seen;
    return { item, score, taste, creator, velocity, topTag: strongestTag(item.tags, signals) };
  });
  const pool = [...scored];
  const picked: typeof scored = [];
  while (pool.length && picked.length < 24) {
    let best = 0;
    let bestScore = -Infinity;
    for (let index = 0; index < pool.length; index += 1) {
      const candidate = pool[index];
      let penalty = 1;
      const last = picked[picked.length - 1];
      const before = picked[picked.length - 2];
      if (last && last.item.username === candidate.item.username) penalty *= 0.4;
      if (before && before.item.username === candidate.item.username) penalty *= 0.72;
      if (last && candidate.topTag && last.topTag === candidate.topTag) penalty *= 0.64;
      const value = candidate.score * penalty;
      if (value > bestScore) {
        bestScore = value;
        best = index;
      }
    }
    picked.push(pool.splice(best, 1)[0]);
  }
  return picked.map(({ item, taste, creator, velocity, topTag }) => ({
    ...item,
    reason: reasonFor(item.displayName, topTag, taste, creator, velocity),
  }));
}

function strongestTag(tags: string[], signals: Signals) {
  return [...tags].sort((a, b) => (signals.tags.get(b) ?? 0) - (signals.tags.get(a) ?? 0))[0] ?? "";
}

function reasonFor(name: string, tag: string, taste: number, creator: number, velocity: number) {
  if (tag && taste >= 1.5) return `Because you keep coming back to ${tag}`;
  if (creator >= 4) return `From ${name.split(" ")[0]}, a cook you follow`;
  if (velocity >= 1.15) return "Moving through the kitchen";
  return "Fresh from the pass";
}
