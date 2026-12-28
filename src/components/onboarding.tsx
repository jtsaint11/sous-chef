"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/ui";
import { act, postJson } from "@/lib/client";
import { phoneHash } from "@/lib/phone-hash";

type Person = {
  id: string;
  name: string;
  handle: string;
  avatar_url: string;
  recipe_count: number;
  is_following: boolean;
};

const INVITE = "Join me on Sous Chef — share recipes and see what friends are cooking: https://souschefsocial.com";

export function OnboardingFlow() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [people, setPeople] = useState<Person[]>([]);
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/friends/suggested")
      .then((res) => res.json())
      .then((data: { people?: Person[] }) => setPeople(data.people ?? []))
      .catch(() => setPeople([]));
  }, []);

  async function follow(handle: string) {
    await act({ type: "follow", username: handle });
    setPeople((current) => current.map((person) => (person.handle === handle ? { ...person, is_following: true } : person)));
  }

  async function followAll() {
    setBusy(true);
    try {
      for (const person of people.filter((item) => !item.is_following)) {
        await act({ type: "follow", username: person.handle });
      }
      setPeople((current) => current.map((person) => ({ ...person, is_following: true })));
    } finally {
      setBusy(false);
    }
  }

  async function savePhone() {
    const hash = await phoneHash(phone);
    if (!hash) {
      setNote("Enter a phone number friends can use to find you.");
      return;
    }
    await postJson("/api/onboarding/phone", { hash });
    setNote("Friends who have your number can find you.");
  }

  async function invite() {
    try {
      if (navigator.share) {
        await navigator.share({ text: INVITE, url: "https://souschefsocial.com" });
        return;
      }
    } catch {
      // Fall through to the clipboard when the share sheet is dismissed or unavailable.
    }
    await navigator.clipboard.writeText(INVITE);
    setNote("Invite link copied.");
  }

  async function finish(next: string) {
    await postJson("/api/onboarding/complete", {});
    router.push(next);
    router.refresh();
  }

  return (
    <main className="mx-auto min-h-screen max-w-lg bg-bg px-5 py-10 text-ink">
      {step === 1 ? (
        <section>
          <Header icon="people" title="Friends on Sous Chef" />
          <div className="mt-6 rounded-[24px] bg-chip p-4">
            <p className="font-semibold">Let friends find you</p>
            <p className="mt-1 text-sm text-muted">Save a private match code for your number. The number itself is not stored.</p>
            <input className="field mt-3" inputMode="tel" autoComplete="tel" placeholder="Phone number" value={phone} onChange={(event) => setPhone(event.target.value)} />
            <button type="button" className="btn btn-primary mt-3 w-full" onClick={() => void savePhone()}>Save my number</button>
          </div>
          <div className="mt-8 flex items-center justify-between">
            <p className="text-xs font-semibold tracking-[0.14em] text-muted">SUGGESTED FOR YOU</p>
            <button type="button" className="text-sm font-semibold text-terra" disabled={busy} onClick={() => void followAll()}>Follow all</button>
          </div>
          <ul className="mt-3 divide-y divide-line">
            {people.map((person) => (
              <li key={person.id} className="flex items-center gap-3 py-3">
                <Avatar name={person.name} hue={16} src={person.avatar_url} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{person.name}</p>
                  <p className="truncate text-sm text-muted">@{person.handle} · {person.recipe_count} recipes</p>
                </div>
                <button type="button" className={`rounded-full px-3 py-1.5 text-sm font-semibold ${person.is_following ? "bg-chip text-muted" : "border border-terra text-terra"}`} onClick={() => void follow(person.handle)}>
                  {person.is_following ? "Following" : "Follow"}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="mt-4 flex w-full items-center gap-3 border-t border-line py-4 text-left" onClick={() => void invite()}>
            <span className="grid h-10 w-10 place-items-center rounded-full bg-chip text-terra">
              <LinkMark />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-terra">Invite friends to Sous Chef</span>
              <span className="block text-sm text-muted">Share a link so they can join you</span>
            </span>
            <span className="text-muted">›</span>
          </button>
          {note ? <p className="mt-2 text-sm text-muted">{note}</p> : null}
          <button type="button" className="btn btn-primary mt-6 w-full" onClick={() => setStep(2)}>Next</button>
        </section>
      ) : (
        <section>
          <Header icon="book" title="Add your first recipe" subtitle="Paste a link, snap a photo, or start from scratch." />
          <div className="mt-8 grid gap-3">
            <Choice title="Paste a link" subtitle="Instagram, TikTok, or any recipe site" onClick={() => void finish("/recipes/new?import=link")} />
            <Choice title="Snap a photo" subtitle="Cookbook, magazine, or recipe card" onClick={() => void finish("/recipes/new?import=photo")} />
            <Choice title="Write from scratch" subtitle="Manual entry" onClick={() => void finish("/recipes/new")} />
          </div>
          <button type="button" className="mt-8 w-full text-center text-sm text-muted" onClick={() => void finish("/")}>Skip for now</button>
        </section>
      )}
    </main>
  );
}

function Header({ icon, title, subtitle }: { icon: "people" | "book"; title: string; subtitle?: string }) {
  return (
    <div className="text-center">
      <div className="mx-auto grid h-16 w-16 place-items-center rounded-full border border-terra text-terra">
        {icon === "people" ? <PeopleMark /> : <BookMark />}
      </div>
      <h1 className="mt-4 font-display text-4xl">{title}</h1>
      {subtitle ? <p className="mt-2 text-muted">{subtitle}</p> : null}
    </div>
  );
}

function Choice({ title, subtitle, onClick }: { title: string; subtitle: string; onClick: () => void }) {
  return (
    <button type="button" className="flex w-full items-center gap-3 rounded-[22px] bg-chip px-4 py-4 text-left" onClick={onClick}>
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-paper text-terra">
        <BookMark />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-muted">{subtitle}</span>
      </span>
      <span className="text-muted">›</span>
    </button>
  );
}

function PeopleMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8" r="3" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="16" cy="9" r="2.4" stroke="currentColor" strokeWidth="1.7" />
      <path d="M3.5 18c.6-3 2.6-4.5 5.5-4.5S14 15 14.5 18" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M14 14.2c2 .2 3.6 1.4 4.2 3.8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function BookMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 5.5c2.2-1 4.4-1 6.5.4V19c-2.1-1.2-4.3-1.2-6.5-.2V5.5Z" stroke="currentColor" strokeWidth="1.7" />
      <path d="M20 5.5c-2.2-1-4.4-1-6.5.4V19c2.1-1.2 4.3-1.2 6.5-.2V5.5Z" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function LinkMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M9 12a4 4 0 0 1 0-5.5l1.5-1.5a4 4 0 0 1 5.7 5.7L15 12" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M15 12a4 4 0 0 1 0 5.5L13.5 19a4 4 0 1 1-5.7-5.7L9 12" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}
