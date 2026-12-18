import Link from "next/link";
import { Suspense } from "react";
import { SubmitButton, VoteButton } from "@/components/engage";
import { Countdown, Podium, Showdown } from "@/components/showdown";
import { Photo } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { getChallenge } from "@/lib/data";
import { prettyDate } from "@/lib/format";

export const metadata = { title: "Weekly Ingredient Challenge" };

export default function Page() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-[1.75rem] bg-chip" />}>
      <Challenge />
    </Suspense>
  );
}

async function Challenge() {
  const user = await getCurrentUser();
  const challenge = await getChallenge(user);
  if (!challenge) {
    return (
      <div>
        <h1 className="font-display text-5xl">No challenge this week</h1>
        <p className="mt-2 text-muted">Check back when the next ingredient drops.</p>
      </div>
    );
  }
  const signedIn = Boolean(user);
  return (
    <div>
      <div className="relative overflow-hidden rounded-[2rem] shadow-[0_22px_50px_rgba(70,40,20,0.18)]">
        <Photo src="/images/citrus-hero.jpg" alt="Sliced grapefruit and oranges" className="aspect-[4/5] sm:aspect-[21/8]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1A1715] via-[#1A1715]/25 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-8">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#F6C7B8]">Weekly Ingredient Challenge</p>
          <h1 className="mt-2 font-display text-5xl leading-none">{challenge.ingredient}</h1>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-white/80">{challenge.description}</p>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-white/75">
            {challenge.open ? <Countdown endsAt={challenge.endsAt} /> : null}
            <span>{challenge.open ? `Voting is open through ${prettyDate(challenge.endsAt)}.` : "Voting for this challenge has closed."}</span>
          </div>
        </div>
      </div>
      {challenge.open ? <Showdown entries={challenge.entries} signedIn={signedIn} /> : null}
      <h2 className="mt-8 font-display text-3xl">Podium</h2>
      <Podium entries={challenge.entries} />

      {challenge.open ? (
        <section className="mt-8 rounded-[1.75rem] bg-paper p-5">
          <h2 className="font-display text-3xl">Submit yours</h2>
          {!signedIn ? (
            <p className="mt-2">
              <Link href="/sign-in?next=/challenge" className="font-semibold text-terra">
                Sign in
              </Link>{" "}
              to put a recipe or a cooked plate into the gallery.
            </p>
          ) : challenge.mine.length === 0 ? (
            <p className="mt-2 text-muted">Everything you&apos;ve published is already in, or you haven&apos;t posted yet.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {challenge.mine.map((item) => (
                <li key={`${item.kind}-${item.id}`} className="flex items-center justify-between gap-3">
                  <span>
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted">{item.kind === "recipe" ? "Recipe" : "Dish"}</span>
                    <span className="mt-0.5 block font-semibold">{item.title}</span>
                  </span>
                  <SubmitButton kind={item.kind} id={item.id} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <h2 className="mt-10 font-display text-3xl">The gallery</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {challenge.entries.map((entry) => (
          <article key={entry.id} className="card">
            <Link href={entry.href}>
              <Photo src={entry.image} alt={entry.imageAlt} className="aspect-[4/3]" />
            </Link>
            <div className="space-y-2 p-4">
              <p className="text-sm text-muted">
                {entry.displayName}
              </p>
              <h3 className="font-display text-2xl">
                <Link href={entry.href}>{entry.title}</Link>
              </h3>
              {entry.notes ? <p className="line-clamp-2 text-sm">{entry.notes}</p> : null}
              <div className="h-1.5 overflow-hidden rounded-full bg-chip">
                <div className="h-full rounded-full bg-terra" style={{ width: `${Math.max(6, (entry.votes / Math.max(1, ...challenge.entries.map((item) => item.votes))) * 100)}%` }} />
              </div>
              {challenge.open ? (
                <VoteButton entryId={entry.id} voted={entry.voted} count={entry.votes} signedIn={signedIn} mine={entry.mine} />
              ) : (
                <p className="text-sm font-semibold">{entry.votes} {entry.votes === 1 ? "vote" : "votes"}</p>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
