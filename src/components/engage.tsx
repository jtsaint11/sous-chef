"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { CloseIcon, HeartIcon } from "@/components/icons";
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
  ["copyright", "Copyright"],
  ["unsafe", "Unsafe advice"],
  ["spam", "Spam"],
  ["inappropriate", "Inappropriate"],
  ["other", "Other"],
] as const;

function SafetySheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="safety-sheet-title"
        className="absolute inset-x-0 bottom-0 max-h-[88vh] overflow-auto rounded-t-3xl border border-line bg-paper p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:inset-auto md:left-1/2 md:top-1/2 md:w-[26rem] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-3xl md:pb-4"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <p id="safety-sheet-title" className="font-display text-2xl">
            {title}
          </p>
          <button type="button" aria-label="Close" onClick={onClose}>
            <CloseIcon size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function ReportButton({
  targetType,
  targetId,
  signedIn,
  compact = false,
}: {
  targetType: "post" | "recipe" | "comment" | "user";
  targetId: string;
  signedIn: boolean;
  compact?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function close() {
    if (pending) return;
    setOpen(false);
    setReason("");
    setDetails("");
    setError("");
  }

  function start() {
    if (!signedIn) {
      signIn(router);
      return;
    }
    setOpen(true);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!reason) {
      setError("Choose a reason.");
      return;
    }
    setPending(true);
    setError("");
    try {
      await act({ type: "report", targetType, targetId, reason, details });
      setDone(true);
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the report.");
    } finally {
      setPending(false);
    }
  }

  if (done) return <p className={compact ? "text-[10px] text-muted" : "text-sm text-olive"}>Report received. Thank you.</p>;

  const triggerClass = compact
    ? "text-[10px] font-medium tracking-[0.04em] text-muted/80 hover:text-muted"
    : "text-sm text-muted hover:text-ink";

  return (
    <>
      <button type="button" className={triggerClass} onClick={start}>
        Report
      </button>
      {open ? (
        <SafetySheet title="Report" onClose={close}>
          <form onSubmit={submit} className="space-y-3">
            <p className="text-sm text-muted">Choose a reason, then submit. Nothing is sent until you confirm.</p>
            <fieldset className="space-y-1">
              <legend className="sr-only">Why are you reporting this?</legend>
              {REASONS.map(([value, label]) => (
                <label key={value} className="flex cursor-pointer items-center gap-3 rounded-2xl px-2 py-2 hover:bg-chip">
                  <input
                    type="radio"
                    name={`reason-${targetId}`}
                    value={value}
                    checked={reason === value}
                    onChange={() => setReason(value)}
                  />
                  <span className="font-semibold">{label}</span>
                </label>
              ))}
            </fieldset>
            <label className="block text-sm font-semibold">
              Optional note
              <textarea
                className="field mt-1 min-h-20 font-normal"
                maxLength={500}
                value={details}
                onChange={(event) => setDetails(event.target.value)}
                placeholder="Anything else we should know"
              />
            </label>
            {error ? <p className="text-sm text-terra">{error}</p> : null}
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-primary" type="submit" disabled={pending || !reason}>
                {pending ? "Sending…" : "Submit report"}
              </button>
              <button className="btn btn-ghost" type="button" onClick={close} disabled={pending}>
                Cancel
              </button>
            </div>
          </form>
        </SafetySheet>
      ) : null}
    </>
  );
}

export function BlockButton({
  username,
  blocked,
  signedIn,
  compact = false,
}: {
  username: string;
  blocked: boolean;
  signedIn: boolean;
  compact?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function close() {
    if (pending) return;
    setOpen(false);
    setError("");
  }

  function start() {
    if (!signedIn) {
      signIn(router);
      return;
    }
    setOpen(true);
  }

  async function run() {
    setPending(true);
    setError("");
    try {
      await act({ type: blocked ? "unblock" : "block", username });
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update that block.");
    } finally {
      setPending(false);
    }
  }

  const triggerClass = compact
    ? "text-[10px] font-medium tracking-[0.04em] text-muted/80 hover:text-muted"
    : blocked
      ? "btn btn-ghost"
      : "text-sm text-muted hover:text-ink";

  return (
    <>
      <button type="button" className={triggerClass} onClick={start}>
        {blocked ? "Unblock" : compact ? "Block" : `Block @${username}`}
      </button>
      {open ? (
        <SafetySheet title={blocked ? `Unblock @${username}` : `Block @${username}`} onClose={close}>
          <p className="text-sm leading-relaxed text-muted">
            {blocked
              ? "Their recipes and plates will show up in your feeds again."
              : "Blocking hides their recipes and plates from your feeds. You can unblock them later."}
          </p>
          {error ? <p className="mt-3 text-sm text-terra">{error}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" disabled={pending} onClick={() => void run()}>
              {pending ? "Saving…" : blocked ? "Unblock user" : "Block user"}
            </button>
            <button type="button" className="btn btn-ghost" disabled={pending} onClick={close}>
              Cancel
            </button>
          </div>
        </SafetySheet>
      ) : null}
    </>
  );
}

export function SafetyFooter({
  targetType,
  targetId,
  username,
  signedIn,
}: {
  targetType: "post" | "recipe";
  targetId: string;
  username: string;
  signedIn: boolean;
}) {
  return (
    <footer className="mt-10 flex items-center justify-center gap-2.5 pb-2 text-[10px] leading-none text-muted">
      <ReportButton targetType={targetType} targetId={targetId} signedIn={signedIn} compact />
      <span aria-hidden className="text-muted/50">
        ·
      </span>
      <BlockButton username={username} blocked={false} signedIn={signedIn} compact />
    </footer>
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

