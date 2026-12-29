"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { HeartIcon } from "@/components/icons";
import { act } from "@/lib/client";
import { tap } from "@/lib/haptics";

function signIn(router: ReturnType<typeof useRouter>) {
  const next = window.location.pathname + window.location.search;
  router.push(`/sign-in?next=${encodeURIComponent(next)}`);
}

export function LikeButton({
  targetType,
  targetId,
  liked,
  count,
  signedIn,
}: {
  targetType: "post" | "recipe";
  targetId: string;
  liked: boolean;
  count: number;
  signedIn: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<{ id: string; liked: boolean; count: number } | null>(null);
  const optimistic = pending && pending.id === targetId && (pending.liked !== liked || pending.count !== count) ? pending : null;
  const on = optimistic ? optimistic.liked : liked;
  const n = optimistic ? optimistic.count : count;
  const [error, setError] = useState("");
  const [pop, setPop] = useState(false);

  async function toggle() {
    if (!signedIn) {
      signIn(router);
      return;
    }
    const next = !on;
    setPending({ id: targetId, liked: next, count: Math.max(0, n + (next ? 1 : -1)) });
    if (next) {
      tap(18);
      setPop(true);
    }
    setError("");
    try {
      await act({ type: next ? "like" : "unlike", targetType, targetId });
      router.refresh();
    } catch (err) {
      setPending(null);
      setError(err instanceof Error ? err.message : "Could not update the like.");
    }
  }

  return (
    <span className="inline-flex flex-col">
      <button type="button" className={`inline-flex items-center gap-1 text-sm font-semibold ${on ? "text-[#E85D04]" : "text-ink"}`} aria-pressed={on} onClick={toggle}>
        <span className={`like-hat ${pop ? "like-hat-pop" : ""}`} onAnimationEnd={() => setPop(false)}>
          <HeartIcon filled={on} size={18} />
        </span>
        <span className="nums">{n}</span>
      </button>
      {error ? <span className="mt-1 text-xs text-terra">{error}</span> : null}
    </span>
  );
}

export function FollowButton({
  username,
  following,
  signedIn,
  variant = "solid",
}: {
  username: string;
  following: boolean;
  signedIn: boolean;
  variant?: "solid" | "text";
}) {
  const router = useRouter();
  const [pending, setPending] = useState<{ username: string; on: boolean } | null>(null);
  const on = pending && pending.username === username && pending.on !== following ? pending.on : following;
  const [error, setError] = useState("");

  async function toggle() {
    if (!signedIn) {
      signIn(router);
      return;
    }
    const next = !on;
    setPending({ username, on: next });
    setError("");
    window.dispatchEvent(new CustomEvent("chef-follow", { detail: { username, following: next } }));
    try {
      await act({ type: next ? "follow" : "unfollow", username });
      router.refresh();
    } catch (err) {
      setPending(null);
      window.dispatchEvent(new CustomEvent("chef-follow", { detail: { username, following: !next } }));
      setError(err instanceof Error ? err.message : "Could not update that follow.");
    }
  }

  return (
    <span>
      <button
        type="button"
        className={variant === "text" ? `text-[13px] font-semibold ${on ? "text-muted" : "text-terra"}` : `btn ${on ? "btn-ghost" : "btn-primary"}`}
        onClick={toggle}
      >
        {on ? "Following" : "Follow"}
      </button>
      {error ? <span className="mt-1 block text-xs text-terra">{error}</span> : null}
    </span>
  );
}

export function CommentForm({
  targetType,
  targetId,
  signedIn,
}: {
  targetType: "post" | "recipe";
  targetId: string;
  signedIn: boolean;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!signedIn) {
      signIn(router);
      return;
    }
    setPending(true);
    setError("");
    try {
      await act({ type: "comment", targetType, targetId, body });
      setBody("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not post that comment.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-2">
      <label className="block text-sm font-semibold" htmlFor={`comment-${targetId}`}>
        Add a comment
      </label>
      <textarea
        id={`comment-${targetId}`}
        className="field min-h-24"
        maxLength={500}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        placeholder={signedIn ? "What did you think, or what would you change?" : "Sign in to join the conversation."}
      />
      {error ? <p className="text-sm text-terra">{error}</p> : null}
      <button className="btn btn-olive" type="submit" disabled={pending || body.trim().length === 0}>
        {pending ? "Posting…" : "Comment"}
      </button>
    </form>
  );
}

const REASONS = [
  ["copyright", "Copyright / Attribution"],
  ["unsafe", "Unsafe cooking advice"],
  ["spam", "Spam"],
  ["inappropriate", "Inappropriate"],
  ["other", "Other"],
] as const;

export function ReportButton({
  targetType,
  targetId,
  signedIn,
}: {
  targetType: "post" | "recipe" | "comment";
  targetId: string;
  signedIn: boolean;
}) {
  const router = useRouter();
  const [reason, setReason] = useState("spam");
  const [details, setDetails] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!signedIn) {
      signIn(router);
      return;
    }
    setPending(true);
    setError("");
    try {
      await act({ type: "report", targetType, targetId, reason, details });
      setDone(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the report.");
    } finally {
      setPending(false);
    }
  }

  if (done) return <p className="text-sm text-olive">Report received. Thank you.</p>;

  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-muted hover:text-ink">Report</summary>
      <form onSubmit={submit} className="mt-2 space-y-2 rounded-2xl bg-chip p-3">
        <label className="block font-semibold" htmlFor={`reason-${targetId}`}>
          Why are you reporting this?
        </label>
        <select id={`reason-${targetId}`} className="field" value={reason} onChange={(event) => setReason(event.target.value)}>
          {REASONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <textarea className="field min-h-20" maxLength={500} value={details} onChange={(event) => setDetails(event.target.value)} placeholder="Optional details" />
        {error ? <p className="text-terra">{error}</p> : null}
        <button className="btn btn-ghost" type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send report"}
        </button>
      </form>
    </details>
  );
}

export function BlockButton({ username, blocked, signedIn }: { username: string; blocked: boolean; signedIn: boolean }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");

  async function run(on: boolean) {
    if (!signedIn) {
      signIn(router);
      return;
    }
    setError("");
    try {
      await act({ type: on ? "block" : "unblock", username });
      setConfirming(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update that block.");
    }
  }

  if (blocked) {
    return (
      <button type="button" className="btn btn-ghost" onClick={() => run(false)}>
        Unblock
      </button>
    );
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      {confirming ? (
        <span className="flex gap-2">
          <button type="button" className="btn btn-primary" onClick={() => run(true)}>
            Confirm block
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setConfirming(false)}>
            Cancel
          </button>
        </span>
      ) : (
        <button type="button" className="text-sm text-muted hover:text-ink" onClick={() => setConfirming(true)}>
          Block @{username}
        </button>
      )}
      {error ? <span className="text-xs text-terra">{error}</span> : null}
    </span>
  );
}

export function VoteButton({ entryId, voted, count, signedIn, mine }: { entryId: string; voted: boolean; count: number; signedIn: boolean; mine: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState<{ id: string; voted: boolean; count: number } | null>(null);
  const optimistic = pending && pending.id === entryId && (pending.voted !== voted || pending.count !== count) ? pending : null;
  const on = optimistic ? optimistic.voted : voted;
  const n = optimistic ? optimistic.count : count;
  const [error, setError] = useState("");

  if (mine) return <span className="text-sm text-muted">{count} {count === 1 ? "vote" : "votes"}</span>;

  async function toggle() {
    if (!signedIn) {
      router.push("/sign-in?next=%2Fchallenge");
      return;
    }
    const next = !on;
    setPending({ id: entryId, voted: next, count: Math.max(0, n + (next ? 1 : -1)) });
    setError("");
    try {
      await act({ type: next ? "vote" : "unvote", entryId });
      router.refresh();
    } catch (err) {
      setPending(null);
      setError(err instanceof Error ? err.message : "Could not record that vote.");
    }
  }

  return (
    <span className="inline-flex flex-col items-start">
      <button type="button" className={`btn ${on ? "btn-olive" : "btn-primary"}`} aria-pressed={on} onClick={toggle}>
        {on ? "Voted" : "Vote"} · {n}
      </button>
      {error ? <span className="mt-1 text-xs text-terra">{error}</span> : null}
    </span>
  );
}

export function SubmitButton({ kind, id }: { kind: "recipe" | "post"; id: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit() {
    setPending(true);
    setError("");
    try {
      await act({ type: "enterChallenge", kind, id });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not enter that.");
    } finally {
      setPending(false);
    }
  }

  return (
    <span>
      <button type="button" className="btn btn-primary" onClick={submit} disabled={pending}>
        {pending ? "Submitting…" : "Submit"}
      </button>
      {error ? <span className="mt-1 block text-xs text-terra">{error}</span> : null}
    </span>
  );
}

export function MarkRead({ unread }: { unread: boolean }) {
  const router = useRouter();
  const once = useRef(false);
  useEffect(() => {
    if (!unread || once.current) return;
    once.current = true;
    act({ type: "markRead" })
      .then(() => router.refresh())
      .catch(() => undefined);
  }, [unread, router]);
  return null;
}

