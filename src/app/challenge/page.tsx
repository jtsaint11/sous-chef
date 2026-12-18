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
      <div className="border-b border-line pb-6">
        <Photo src="/images/citrus-hero.jpg" alt="Sliced grapefruit and oranges" className="aspect-[16/9]" />
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Weekly ingredient</p>
        <h1 className="mt-1 font-display text-5xl leading-none tracking-[-0.03em]">{challenge.ingredient}</h1>
        <p className="mt-3 max-w-xl font-display text-xl italic leading-relaxed">{challenge.description}</p>
        <div className="nums mt-3 flex flex-wrap items-center gap-3 text-sm text-muted">
          {challenge.open ? <Countdown endsAt={challenge.endsAt} /> : null}
          <span>{challenge.open ? `Voting is open through ${prettyDate(challenge.endsAt)}.` : "Voting for this challenge has closed."}</span>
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
