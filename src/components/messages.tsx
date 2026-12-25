"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MessageIcon, SearchIcon, SendIcon } from "@/components/icons";
import { act } from "@/lib/client";
import { ago, clockTime, dayLabel, minutesLabel } from "@/lib/format";
import { tap } from "@/lib/haptics";
import type { ChatMessage, MessagePerson, ThreadPreview } from "@/lib/social";
import { Avatar } from "./ui";

type Cook = { username: string; display_name: string; hue: number; avatar_url?: string; bio?: string };

export function MessagesInbox({
  threads,
  people,
  source,
  initialUsername = "",
}: {
  threads: ThreadPreview[];
  people: MessagePerson[];
  source: "following" | "suggested";
  initialUsername?: string;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const unread = threads.filter((thread) => thread.unread).length;
  const shown = threads.filter((thread) => {
    if (filter === "unread" && !thread.unread) return false;
    const needle = query.trim().toLowerCase().replace(/^@/, "");
    const hay = `${thread.displayName} ${thread.username} ${thread.snippet}`.toLowerCase();
    return hay.includes(needle);
  });

  return (
    <div className="mx-auto max-w-[560px] pb-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h1 className="font-display text-4xl tracking-[-0.03em]">Messages</h1>
          {unread ? (
            <span className="nums rounded-full bg-terra px-2 py-0.5 text-[11px] font-semibold text-white">{unread}</span>
          ) : null}
        </div>
        <NewMessage initialUsername={initialUsername} />
      </div>

      {threads.length ? (
        <>
          <label className="relative mt-5 block">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
              <SearchIcon size={16} />
            </span>
            <input
              className="field rounded-full pl-9"
              placeholder="Search people or messages"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search messages"
            />
          </label>
          <div className="mt-3 flex gap-2">
            <FilterPill active={filter === "all"} onClick={() => setFilter("all")}>All</FilterPill>
            <FilterPill active={filter === "unread"} onClick={() => setFilter("unread")}>Unread</FilterPill>
          </div>
          <ul className="mt-2">
            {shown.map((thread) => (
              <li key={thread.id}>
                <Link href={`/messages/${thread.id}`} className="flex items-center gap-3 py-3 active:opacity-70">
                  <Avatar name={thread.displayName} hue={thread.hue} size={52} src={thread.avatarUrl} />
                  <span className="min-w-0 flex-1 border-b border-line pb-3">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={`truncate ${thread.unread ? "font-semibold" : "font-semibold"}`}>{thread.displayName}</span>
                      <span className="nums shrink-0 text-xs text-muted">{ago(thread.createdAt)}</span>
                    </span>
                    <span className="mt-0.5 flex items-center gap-2">
                      <span className={`line-clamp-2 text-sm ${thread.unread ? "font-semibold text-ink" : "text-muted"}`}>
                        {thread.lastMine ? "You: " : ""}
                        {thread.snippet || "Shared a recipe"}
                      </span>
                      {thread.unread ? <span className="ml-auto h-2 w-2 shrink-0 rounded-full bg-terra" /> : null}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted">@{thread.username}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {shown.length === 0 ? <p className="mt-6 text-sm text-muted">No conversations match that search.</p> : null}
        </>
      ) : (
        <EmptyInbox people={people} source={source} />
      )}
    </div>
  );
}

function FilterPill({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-sm font-semibold ${active ? "bg-ink text-paper" : "border border-line bg-paper text-ink"}`}
    >
      {children}
    </button>
  );
}

function EmptyInbox({ people, source }: { people: MessagePerson[]; source: "following" | "suggested" }) {
  return (
    <div className="mt-10">
      <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-chip text-terra">
        <MessageIcon size={26} />
      </div>
      <h2 className="mt-4 text-center font-display text-3xl">No conversations yet</h2>
      <p className="mx-auto mt-2 max-w-sm text-center text-sm leading-relaxed text-muted">
        Write to a cook about a recipe, a plate, or what you are making tonight.
      </p>
      <div className="mt-5 flex justify-center">
        <NewMessage label="New Message" />
      </div>
      {people.length ? (
        <section className="mt-8">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
            {source === "following" ? "Start a conversation" : "Cooks you can write to"}
          </h3>
          <ul className="mt-3 divide-y divide-line">
            {people.map((person) => (
              <li key={person.username}>
                <StartChat person={person} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function StartChat({ person }: { person: MessagePerson }) {
  const router = useRouter();
  async function open() {
    tap(8);
    const data = (await fetch(`/api/messages/with/${person.username}`).then((res) => res.json())) as { conversationId?: string | null };
    router.push(data.conversationId ? `/messages/${data.conversationId}` : `/messages/new?to=${person.username}`);
  }
  return (
    <button type="button" onClick={() => void open()} className="flex w-full items-center gap-3 py-3 text-left">
      <Avatar name={person.displayName} hue={person.hue} size={48} src={person.avatarUrl} />
      <span className="min-w-0">
        <span className="block truncate font-semibold">{person.displayName}</span>
        <span className="block truncate text-sm text-muted">@{person.username}</span>
      </span>
    </button>
  );
}

export function NewMessage({ initialUsername = "", label = "New message" }: { initialUsername?: string; label?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(Boolean(initialUsername));
  const [cooks, setCooks] = useState<Cook[]>([]);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open || cooks.length) return;
    void fetch("/api/messages/people")
      .then((res) => res.json())
      .then((data: { cooks?: Cook[] }) => setCooks(data.cooks ?? []))
      .catch(() => undefined);
  }, [open, cooks.length]);

  useEffect(() => {
    if (!initialUsername) return;
    void openCook(initialUsername);
    // Open the requested cook once when the inbox is asked to start that chat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUsername]);

  const needle = query.trim().toLowerCase().replace(/^@/, "");
  const shown = cooks.filter((cook) => `${cook.display_name} ${cook.username} ${cook.bio ?? ""}`.toLowerCase().includes(needle));

  async function openCook(username: string) {
    tap(8);
    const data = (await fetch(`/api/messages/with/${username}`).then((res) => res.json())) as { conversationId?: string | null };
    router.push(data.conversationId ? `/messages/${data.conversationId}` : `/messages/new?to=${username}`);
  }

  return (
    <div>
      <button
        type="button"
        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-terra px-3.5 text-sm font-semibold text-white"
        onClick={() => {
          tap(8);
          setOpen(true);
        }}
      >
        <SendIcon size={16} />
        {label}
      </button>
      {open ? (
        <div className="fixed inset-0 z-[70] grid place-items-end bg-black/40 p-0 sm:place-items-center sm:p-4" onClick={() => setOpen(false)}>
          <div className="max-h-[86dvh] w-full max-w-md overflow-hidden rounded-t-3xl border border-line bg-paper pb-[env(safe-area-inset-bottom)] sm:rounded-3xl sm:pb-0" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2 className="font-display text-2xl">New message</h2>
              <button type="button" className="text-sm font-semibold text-muted" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
            <div className="p-4">
              <input className="field rounded-full" placeholder="Search cooks" value={query} onChange={(event) => setQuery(event.target.value)} />
              <ul className="mt-3 max-h-[52dvh] overflow-auto">
                {shown.map((cook) => (
                  <li key={cook.username}>
                    <button type="button" className="flex w-full items-center gap-3 py-2.5 text-left" onClick={() => void openCook(cook.username)}>
                      <Avatar name={cook.display_name} hue={cook.hue} size={44} src={cook.avatar_url} />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{cook.display_name}</span>
                        <span className="block truncate text-sm text-muted">@{cook.username}</span>
                        {cook.bio ? <span className="mt-0.5 line-clamp-1 block text-xs text-muted">{cook.bio}</span> : null}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ThreadIntro({
  username,
  displayName,
  hue,
  avatarUrl,
  bio,
  profileHref,
}: {
  username: string;
  displayName: string;
  hue: number;
  avatarUrl: string;
  bio: string;
  profileHref: string;
}) {
  return (
    <div className="flex flex-col items-center px-4 py-6 text-center">
      <Avatar name={displayName} hue={hue} size={84} src={avatarUrl} />
      <p className="mt-3 font-display text-3xl leading-none">{displayName}</p>
      <p className="mt-1 text-sm text-muted">@{username}</p>
      {bio ? <p className="mt-2 max-w-sm font-display text-[17px] italic leading-snug text-ink/80">{bio}</p> : null}
      <Link href={profileHref} className="mt-3 rounded-full border border-line px-3 py-1 text-sm font-semibold">
        View Profile
      </Link>
    </div>
  );
}

export function Chat({
  conversationId,
  username,
  initial,
  intro,
}: {
  conversationId: string;
  username: string;
  initial: ChatMessage[];
  intro?: ReactNode;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState(initial);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const latest = useRef(initial.at(-1)?.createdAt ?? "");
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!conversationId) return;
    void act({ type: "markThread", conversationId }).catch(() => undefined);
  }, [conversationId]);

  useEffect(() => {
    if (!conversationId) return;
    const timer = window.setInterval(() => {
      const after = latest.current;
      void fetch(`/api/messages/${conversationId}${after ? `?after=${encodeURIComponent(after)}` : ""}`)
        .then((res) => res.json())
        .then((data: { messages?: ChatMessage[] }) => {
          const incoming = data.messages ?? [];
          if (!incoming.length) return;
          latest.current = incoming.at(-1)?.createdAt ?? latest.current;
          setMessages((current) => {
            const ids = new Set(current.map((item) => item.id));
            const fresh = incoming.filter((item) => !ids.has(item.id));
            if (!fresh.length) return current;
            const next = current.filter((item) => !item.id.startsWith("tmp-") || !fresh.some((row) => row.mine && row.body === item.body));
            return [...next, ...fresh];
          });
        })
        .catch(() => undefined);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [conversationId]);

  useEffect(() => {
    if (!messages.length) return;
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [messages.length]);

  useEffect(() => {
    const node = area.current;
    if (!node) return;
    node.style.height = "0px";
    node.style.height = `${Math.min(node.scrollHeight, 120)}px`;
  }, [body]);

  const rows = useMemo(() => groupMessages(messages), [messages]);

  async function send() {
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    setBody("");
    const optimistic: ChatMessage = { id: `tmp-${Date.now()}`, body: text, mine: true, createdAt: new Date().toISOString(), share: null };
    setMessages((current) => [...current, optimistic]);
    tap(8);
    try {
      const result = (await act({ type: "send", usernames: [username], body: text })) as { conversationId?: string };
      if (!conversationId && result.conversationId) router.replace(`/messages/${result.conversationId}`);
    } catch {
      setMessages((current) => current.filter((item) => item.id !== optimistic.id));
      setBody(text);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto py-2">
        {intro}
        {rows.map((row) =>
          row.kind === "day" ? (
            <p key={row.key} className="py-3 text-center text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
              {row.label}
            </p>
          ) : (
            <div key={row.message.id} className={`flex ${row.message.mine ? "justify-end" : "justify-start"} ${row.tight ? "mt-0.5" : "mt-2"}`}>
              <div
                className={`max-w-[80%] px-3 py-2 ${
                  row.message.mine ? "bg-terra text-white" : "border border-line bg-paper text-ink"
                } ${bubbleRadius(row.message.mine, row.tight, row.last)}`}
              >
                {row.message.body ? <p className="whitespace-pre-wrap text-sm leading-relaxed">{row.message.body}</p> : null}
                {row.message.share ? (
                  <Link href={row.message.share.href} className={`mt-2 flex gap-2 overflow-hidden rounded-xl border ${row.message.mine ? "border-white/20" : "border-line bg-bg"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {row.message.share.image ? <img src={row.message.share.image} alt="" className="h-16 w-16 object-cover" /> : null}
                    <span className="min-w-0 py-2 pr-2">
                      <span className="block truncate font-display text-base leading-tight">{row.message.share.title}</span>
                      <span className={`nums block text-xs ${row.message.mine ? "text-white/70" : "text-muted"}`}>
                        {row.message.share.author}
                        {row.message.share.minutes ? ` · ${minutesLabel(row.message.share.minutes)}` : ""}
                      </span>
                    </span>
                  </Link>
                ) : null}
                {row.last ? <p className={`nums mt-1 text-[10px] ${row.message.mine ? "text-white/70" : "text-muted"}`}>{clockTime(row.message.createdAt)}</p> : null}
              </div>
            </div>
          ),
        )}
      </div>
      <form
        className="flex items-end gap-2 border-t border-line pt-3"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <textarea
          ref={area}
          className="field max-h-[120px] min-h-11 flex-1 resize-none rounded-full py-2.5"
          placeholder="Message"
          value={body}
          maxLength={500}
          rows={1}
          onChange={(event) => setBody(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void send();
            }
          }}
        />
        <button
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-terra text-white disabled:opacity-40"
          type="submit"
          disabled={sending || !body.trim()}
          aria-label="Send"
        >
          <SendIcon size={18} />
        </button>
      </form>
    </div>
  );
}

function bubbleRadius(mine: boolean, tight: boolean, last: boolean) {
  if (mine) return `${tight ? "rounded-2xl rounded-tr-md" : "rounded-2xl"} ${last ? "rounded-br-md" : ""}`;
  return `${tight ? "rounded-2xl rounded-tl-md" : "rounded-2xl"} ${last ? "rounded-bl-md" : ""}`;
}

function groupMessages(messages: ChatMessage[]) {
  const rows: Array<
    | { kind: "day"; key: string; label: string }
    | { kind: "message"; message: ChatMessage; tight: boolean; last: boolean }
  > = [];
  messages.forEach((message, index) => {
    const prev = messages[index - 1];
    const next = messages[index + 1];
    const day = dayLabel(message.createdAt);
    if (!prev || dayLabel(prev.createdAt) !== day) rows.push({ kind: "day", key: `day-${message.id}`, label: day });
    const tight = Boolean(prev && prev.mine === message.mine && dayLabel(prev.createdAt) === day);
    const last = !next || next.mine !== message.mine || dayLabel(next.createdAt) !== day;
    rows.push({ kind: "message", message, tight, last });
  });
  return rows;
}
