"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { act } from "@/lib/client";
import { ago, minutesLabel } from "@/lib/format";
import { tap } from "@/lib/haptics";
import type { ChatMessage } from "@/lib/social";
import { Avatar } from "./ui";

type Cook = { username: string; display_name: string; hue: number; avatar_url?: string };

export function NewMessage({ initialUsername = "" }: { initialUsername?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(Boolean(initialUsername));
  const [cooks, setCooks] = useState<Cook[]>([]);
  const [query, setQuery] = useState("");
  const [body, setBody] = useState("");
  const [picked, setPicked] = useState(initialUsername);

  useEffect(() => {
    if (!open || cooks.length) return;
    void fetch("/api/cooks")
      .then((res) => res.json())
      .then((data: { cooks?: Cook[] }) => setCooks(data.cooks ?? []))
      .catch(() => undefined);
  }, [open, cooks.length]);

  const shown = cooks.filter((cook) => `${cook.display_name} ${cook.username}`.toLowerCase().includes(query.trim().toLowerCase()));

  async function start() {
    if (!picked || body.trim().length < 1) return;
    const result = (await act({ type: "send", usernames: [picked], body })) as { conversationId?: string };
    tap(8);
    if (result.conversationId) router.push(`/messages/${result.conversationId}`);
    router.refresh();
  }

  return (
    <div>
      <button type="button" className="btn btn-primary" onClick={() => { tap(8); setOpen((value) => !value); }}>
        New message
      </button>
      {open ? (
        <div className="mt-3 border border-line bg-white p-3">
          <input className="field" placeholder="Search cooks" value={query} onChange={(event) => setQuery(event.target.value)} />
          <ul className="mt-2 max-h-48 space-y-1 overflow-auto">
            {shown.map((cook) => (
              <li key={cook.username}>
                <button type="button" className={`flex w-full items-center gap-2 rounded-2xl px-2 py-2 text-left ${picked === cook.username ? "bg-chip" : ""}`} onClick={() => setPicked(cook.username)}>
                  <Avatar name={cook.display_name} hue={cook.hue} size={32} src={cook.avatar_url} />
                  <span className="font-semibold">{cook.display_name}</span>
                  <span className="text-sm text-muted">@{cook.username}</span>
                </button>
              </li>
            ))}
          </ul>
          <textarea className="field mt-2 min-h-16" maxLength={500} placeholder="Write a message" value={body} onChange={(event) => setBody(event.target.value)} />
          <button type="button" className="btn btn-primary mt-2" disabled={!picked || !body.trim()} onClick={() => void start()}>Send</button>
        </div>
      ) : null}
    </div>
  );
}

export function Chat({
  conversationId,
  username,
  initial,
}: {
  conversationId: string;
  username: string;
  initial: ChatMessage[];
}) {
  const [messages, setMessages] = useState(initial);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const latest = useRef(initial.at(-1)?.createdAt ?? "");

  useEffect(() => {
    void act({ type: "markThread", conversationId }).catch(() => undefined);
  }, [conversationId]);

  useEffect(() => {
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
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [messages.length]);

  async function send() {
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    setBody("");
    const optimistic: ChatMessage = { id: `tmp-${Date.now()}`, body: text, mine: true, createdAt: new Date().toISOString(), share: null };
    setMessages((current) => [...current, optimistic]);
    tap(8);
    try {
      await act({ type: "send", usernames: [username], body: text });
    } catch {
      setMessages((current) => current.filter((item) => item.id !== optimistic.id));
      setBody(text);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex h-[calc(100dvh-9rem)] flex-col">
      <div ref={scroller} className="min-h-0 flex-1 space-y-2 overflow-y-auto py-3">
        {messages.map((message) => (
          <div key={message.id} className={`flex ${message.mine ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] px-3 py-2 ${message.mine ? "bg-ink text-white" : "border border-line bg-white"}`}>
              {message.body ? <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.body}</p> : null}
              {message.share ? (
                <Link href={message.share.href} className={`mt-2 flex gap-2 overflow-hidden border ${message.mine ? "border-white/20" : "border-line bg-white"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {message.share.image ? <img src={message.share.image} alt="" className="h-16 w-16 object-cover" /> : null}
                  <span className="min-w-0 py-2 pr-2">
                    <span className="block truncate font-display text-base leading-tight">{message.share.title}</span>
                    <span className={`nums block text-xs ${message.mine ? "text-white/70" : "text-muted"}`}>
                      {message.share.author}{message.share.minutes ? ` · ${minutesLabel(message.share.minutes)}` : ""}
                    </span>
                  </span>
                </Link>
              ) : null}
              <p className={`nums mt-1 text-[10px] ${message.mine ? "text-white/60" : "text-muted"}`}>{ago(message.createdAt)}</p>
            </div>
          </div>
        ))}
      </div>
      <form
        className="flex gap-2 border-t border-line pt-3"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <input className="field" placeholder="Message" value={body} maxLength={500} onChange={(event) => setBody(event.target.value)} />
        <button className="btn btn-primary" type="submit" disabled={sending || !body.trim()}>Send</button>
      </form>
    </div>
  );
}
