"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { act } from "@/lib/client";
import { clock, ingredientLine } from "@/lib/format";
import { clampScale, groupedIngredients, scaleIngredient } from "@/lib/quantity";
import type { Ingredient, Step } from "@/lib/types";
import { stepClips } from "@/lib/step-clips";
import { StepClipReel } from "./step-clip";
import { CookedItPrompt } from "./cooked-it-prompt";
import { ServingsScale } from "./servings-scale";

type Wake = "pending" | "on" | "unsupported" | "denied";

export function CookAlong({
  title,
  slug,
  recipeId,
  ingredients,
  steps,
  signedIn,
  author,
  servings,
  initialScale = 1,
}: {
  title: string;
  slug: string;
  recipeId: string;
  ingredients: Ingredient[];
  steps: Step[];
  signedIn: boolean;
  author: string;
  servings: number;
  initialScale?: number;
}) {
  const router = useRouter();
  void author;
  const last = steps.length + 1;
  const [index, setIndex] = useState(0);
  const [scale, setScale] = useState(() => clampScale(initialScale));
  const scaled = ingredients.map((item) => scaleIngredient(item, scale));
  const [timerState, setTimerState] = useState({ index: -1, left: 0, running: false });
  const [wake, setWake] = useState<Wake>("pending");
  const endRef = useRef<number | null>(null);
  const lockRef = useRef<WakeLockSentinel | null>(null);
  const finished = useRef(false);

  const step = index > 0 && index <= steps.length ? steps[index - 1] : null;
  const timer = step?.timerSeconds ?? null;
  const running = timerState.index === index && timerState.running;
  const left = timerState.index === index ? timerState.left : (timer ?? 0);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function request() {
      if (!("wakeLock" in navigator)) {
        setWake("unsupported");
        return;
      }
      try {
        const lock = await navigator.wakeLock.request("screen");
        if (cancelled) {
          await lock.release().catch(() => undefined);
          return;
        }
        lockRef.current = lock;
        setWake("on");
        lock.addEventListener("release", () => {
          if (lockRef.current === lock) setWake("denied");
        });
      } catch {
        if (!cancelled) setWake("denied");
      }
    }
    request();
    function onVisible() {
      if (document.visibilityState === "visible") request();
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      lockRef.current?.release().catch(() => undefined);
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      if (endRef.current == null) return;
      const remaining = Math.max(0, Math.ceil((endRef.current - Date.now()) / 1000));
      if (remaining <= 0) {
        endRef.current = null;
        setTimerState({ index, left: 0, running: false });
        chime();
      } else {
        setTimerState({ index, left: remaining, running: true });
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [running, index]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setIndex((value) => Math.min(last, value + 1));
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setIndex((value) => Math.max(0, value - 1));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last]);

  useEffect(() => {
    if (!signedIn) return;
    act({ type: "startCook", recipeId, source: "cook_mode" }).catch(() => undefined);
  }, [recipeId, signedIn]);

  useEffect(() => {
    if (!signedIn) return;
    act({ type: "progressCook", recipeId, stepIndex: index }).catch(() => undefined);
  }, [index, recipeId, signedIn]);

  useEffect(() => {
    if (index <= steps.length || !signedIn || finished.current) return;
    finished.current = true;
    act({ type: "finishCook", recipeId, source: "cook_mode" }).catch(() => undefined);
  }, [index, recipeId, signedIn, steps.length]);

  useEffect(() => {
    const upcoming = steps[Math.max(0, index)] ?? steps[0];
    const href = upcoming ? stepClips(upcoming).find((clip) => clip.kind !== "image")?.videoUrl : "";
    if (!href) return;
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "video";
    link.href = href;
    document.head.appendChild(link);
    const video = document.createElement("video");
    video.preload = "auto";
    video.muted = true;
    video.playsInline = true;
    video.src = href;
    video.load();
    return () => {
      link.remove();
    };
  }, [index, steps]);

  async function armWake() {
    if (!("wakeLock" in navigator)) {
      setWake("unsupported");
      return;
    }
    try {
      const lock = await navigator.wakeLock.request("screen");
      lockRef.current = lock;
      setWake("on");
    } catch {
      setWake("denied");
    }
  }

  function startTimer() {
    const seconds = left > 0 ? left : (timer ?? 0);
    endRef.current = Date.now() + seconds * 1000;
    setTimerState({ index, left: seconds, running: true });
  }

  const wakeLabel =
    wake === "on" ? "Screen stays awake" : wake === "unsupported" ? "Wake lock unavailable" : wake === "denied" ? "Tap to keep the screen awake" : "Checking screen";
  const clips = step ? stepClips(step) : [];
  const hasMedia = clips.length > 0;
  const progress = last <= 0 ? 0 : Math.min(1, index / last);

  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-[#121110] text-[#f6efe6]" onPointerDown={wake === "denied" ? armWake : undefined}>
      <header className="grid grid-cols-[5.5rem_minmax(0,1fr)_5.5rem] items-center px-4 pb-2 pt-4 sm:px-8">
        <Link href={`/recipes/${slug}`} className="inline-flex min-h-[38px] w-fit items-center justify-self-start rounded-full border border-white/25 px-3.5 text-sm font-semibold text-[#f6efe6]">
          Exit
        </Link>
        <p className="truncate text-center font-display text-lg">{title}</p>
        <p className="justify-self-end text-sm text-[#cbbbaa]">
          {index === 0 ? "Ingredients" : index > steps.length ? "Done" : `${index} / ${steps.length}`}
        </p>
      </header>
      <div className="px-4 sm:px-8">
        <div className="h-[3px] overflow-hidden rounded-full bg-white/12">
          <div className="h-full rounded-full bg-[#E65F29] transition-[width] duration-200" style={{ width: `${Math.max(6, progress * 100)}%` }} />
        </div>
      </div>
      <main className={`flex min-h-0 flex-1 flex-col overflow-auto px-5 py-4 sm:px-16 sm:py-6 ${step && !hasMedia ? "justify-center" : "justify-start"}`}>
        {index === 0 ? (
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#E65F29]">Before you start</p>
            <h1 className="mt-2 font-display text-4xl sm:text-6xl">Ingredients</h1>
            <div className="mt-6 max-w-xl">
              <ServingsScale servings={servings} scale={scale} onChange={setScale} tone="cook" />
            </div>
            <div className="mt-8 grid gap-6">
              {groupedIngredients(scaled).map((group) => (
                <div key={group.name || "ingredients"}>
                  {group.name ? <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-[#E65F29]">{group.name}</p> : null}
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {group.items.map((item, i) => (
                      <li key={`${item.name}-${i}`} className="text-xl leading-snug sm:text-2xl">
                        {ingredientLine(item)}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        ) : null}
        {step ? (
          <div className={`mx-auto flex w-full max-w-3xl flex-col ${hasMedia ? "" : "items-center text-center"}`}>
            {hasMedia ? (
              <div className="h-[min(44vh,400px)] w-full overflow-hidden rounded-[20px] border border-white/10 bg-[#1c1917] shadow-[0_12px_40px_rgba(0,0,0,0.35)] sm:h-[min(47vh,420px)]">
                <StepClipReel key={index} clips={clips} nextClips={steps[index] ? stepClips(steps[index]) : []} />
              </div>
            ) : null}
            <p className={`text-sm font-semibold uppercase tracking-[0.18em] text-[#E65F29] ${hasMedia ? "mt-5" : ""}`}>Step {index}</p>
            {step.title ? <h1 className="mt-2 max-w-4xl font-display text-[2rem] leading-tight sm:text-5xl">{step.title}</h1> : null}
            <p className={`mt-3 max-w-4xl leading-relaxed ${step.title ? "text-xl sm:text-2xl" : "font-display text-[2rem] leading-tight sm:text-5xl"}`}>{step.body}</p>
            {step.note ? <p className="mt-4 max-w-3xl text-base leading-relaxed text-[#cbbbaa]">{step.note}</p> : null}
            {timer ? (
              <div className="mt-8">
                <p className="nums font-display text-7xl text-[#E65F29] sm:text-8xl">{clock(left)}</p>
                <div className={`mt-4 flex flex-wrap gap-3 ${hasMedia ? "" : "justify-center"}`}>
                  <button
                    type="button"
                    className="btn bg-[#f6efe6] text-[#1b1613]"
                    onClick={() => {
                      if (!running) {
                        startTimer();
                        return;
                      }
                      const remaining = endRef.current == null ? left : Math.max(0, Math.ceil((endRef.current - Date.now()) / 1000));
                      endRef.current = null;
                      setTimerState({ index, left: remaining, running: false });
                    }}
                  >
                    {running ? "Pause" : left > 0 && left < timer ? "Resume" : "Start timer"}
                  </button>
                  <button
                    type="button"
                    className="btn bg-white/10 text-[#f6efe6]"
                    onClick={() => {
                      endRef.current = null;
                      setTimerState({ index, left: timer, running: false });
                    }}
                  >
                    Reset
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
        {index > steps.length ? (
          <div className="relative mx-auto w-full max-w-xl">
            <ConfettiBurst />
            <CookedItPrompt recipeId={recipeId} slug={slug} title={title} tone="cook" />
          </div>
        ) : null}
      </main>
      <footer className="grid grid-cols-2 gap-3 px-4 pb-6 pt-2 sm:px-8">
        <button
          type="button"
          className="min-h-[52px] rounded-full border border-white/25 bg-white/[0.06] py-3 text-lg font-semibold text-[#f6efe6] disabled:opacity-40"
          disabled={index === 0}
          onClick={() => setIndex((value) => Math.max(0, value - 1))}
        >
          Back
        </button>
        <button
          type="button"
          className="min-h-[52px] rounded-full bg-[#E65F29] py-3 text-lg font-semibold text-white disabled:opacity-40"
          onClick={() => {
            if (index >= last) {
              router.replace(`/recipes/${slug}`);
              return;
            }
            setIndex((value) => Math.min(last, value + 1));
          }}
        >
          {index >= last ? "Done" : "Next"}
        </button>
        <p className="col-span-2 text-center text-xs text-[#cbbbaa]">
          {wakeLabel}
          <span className="hidden sm:inline"> · Arrow keys move between steps</span>
        </p>
      </footer>
    </div>
  );
}

function ConfettiBurst() {
  const bits = ["#E04F2E", "#F59E0B", "#fff", "#F6C7B8", "#7CDA9B"];
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 h-40 overflow-hidden" aria-hidden>
      {bits.map((color, index) => (
        <span
          key={color}
          className="absolute top-0 h-2 w-2 rounded-sm"
          style={{
            left: `${12 + index * 18}%`,
            background: color,
            animation: `confetti 1.1s ease-out ${index * 0.05}s both`,
          }}
        />
      ))}
    </div>
  );
}

function chime() {
  const Context = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Context) return;
  const ctx = new Context();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = 660;
  gain.gain.setValueAtTime(0.05, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.5);
  osc.onended = () => ctx.close().catch(() => undefined);
}
