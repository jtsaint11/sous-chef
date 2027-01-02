"use client";

import { useRef, useState } from "react";
import { MicIcon } from "@/components/icons";
import { type OrganizedRecipe } from "@/lib/dictate";
import { organizeNotes } from "@/lib/recipe-parse";

export type VoiceSource = "ai" | "local";

type SpeechResult = { isFinal: boolean; 0: { transcript: string } };
type SpeechEvent = { results: ArrayLike<SpeechResult> };
type SpeechError = { error?: string };
type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechEvent) => void) | null;
  onerror: ((event: SpeechError) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

export function DictatePanel({
  onOrganize,
  open: openProp,
  onOpenChange,
  hideTrigger = false,
}: {
  onOrganize: (recipe: OrganizedRecipe, source: VoiceSource, difficulty?: "easy" | "medium" | "chef") => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}) {
  const [innerOpen, setInnerOpen] = useState(false);
  const open = openProp ?? innerOpen;
  function setOpen(next: boolean | ((value: boolean) => boolean)) {
    const value = typeof next === "function" ? next(open) : next;
    setInnerOpen(value);
    onOpenChange?.(value);
  }
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const base = useRef("");

  function ensure() {
    const host = window as Window & { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };
    const Ctor = host.SpeechRecognition ?? host.webkitSpeechRecognition;
    if (!Ctor) return null;
    if (!recognition.current) {
      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";
      rec.onresult = (event) => {
        let said = "";
        let live = "";
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const piece = result?.[0]?.transcript ?? "";
          if (result?.isFinal) said += `${piece} `;
          else live += piece;
        }
        setInterim(live);
        setTranscript(`${base.current} ${said}`.replace(/\s+/g, " ").trim());
      };
      rec.onerror = (event) => {
        if (event.error === "not-allowed") setError("Microphone access is blocked. Type here, or use your keyboard's dictation key.");
        else if (event.error !== "aborted" && event.error !== "no-speech") setError("Dictation paused. You can keep typing.");
        setListening(false);
      };
      rec.onend = () => setListening(false);
      recognition.current = rec;
    }
    return recognition.current;
  }

  function start() {
    setError("");
    const rec = ensure();
    if (!rec) {
      setError("This browser has no speech recognition. Type the recipe, or use your keyboard's microphone.");
      return;
    }
    base.current = transcript;
    try {
      rec.start();
      setListening(true);
    } catch {
      setError("Dictation is already running.");
    }
  }

  function stop() {
    recognition.current?.stop();
    setListening(false);
    setInterim("");
  }

  async function organize() {
    const spoken = `${transcript} ${interim}`.replace(/\s+/g, " ").trim();
    if (spoken.length < 8) {
      setError("Say a title, what you need, and the steps, then organize.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/recipes/parse-voice", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ transcript: spoken }),
      });
      const data = (await res.json()) as { recipe?: OrganizedRecipe & { difficulty?: "easy" | "medium" | "chef" }; source?: VoiceSource; error?: string };
      const recipe = res.ok && data.recipe?.title ? data.recipe : organizeNotes(spoken);
      const source = res.ok && data.source === "ai" ? "ai" : "local";
      onOrganize(recipe, source, source === "ai" ? data.recipe?.difficulty : undefined);
    } catch {
      const recipe = organizeNotes(spoken);
      onOrganize(recipe, "local");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-[20px] bg-paper">
      {hideTrigger ? null : (
      <button type="button" className="flex w-full items-center gap-3 px-4 py-3 text-left" onClick={() => setOpen((value) => !value)}>
        <span className="grid h-11 w-11 place-items-center rounded-full bg-[#1A1715] text-white">
          <MicIcon size={20} />
        </span>
        <span>
          <span className="block font-display text-xl leading-none">Speak a recipe</span>
          <span className="mt-1 block text-sm text-muted">Talk through the dish. We will sort the ingredients and steps.</span>
        </span>
      </button>
      )}
      {open ? (
        <div className="space-y-3 border-t border-line px-4 py-4">
          <div className="flex items-center gap-3">
            <span className={`relative grid h-16 w-16 place-items-center rounded-full ${listening ? "bg-terra text-white" : "bg-chip text-ink"}`}>
              {listening ? <span className="absolute inset-0 rounded-full border border-terra" style={{ animation: "pulse-ring 1.4s ease-out infinite" }} /> : null}
              <MicIcon size={26} />
            </span>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary" onClick={listening ? stop : start}>
                {listening ? "Pause" : "Start"}
              </button>
              <button type="button" className="btn btn-ghost" onClick={stop}>
                Stop
              </button>
            </div>
          </div>
          <label className="block text-sm font-semibold" htmlFor="spoken-recipe">
            Live transcript
            <textarea
              id="spoken-recipe"
              className="field mt-1 min-h-32 font-normal"
              value={interim ? `${transcript} ${interim}`.trim() : transcript}
              placeholder="Okay so this is my weeknight garlic butter shrimp."
              onChange={(event) => {
                setTranscript(event.target.value);
                setInterim("");
              }}
            />
          </label>
          <button type="button" className="btn btn-olive" disabled={busy} onClick={() => void organize()}>
            {busy ? "Organizing..." : "Organize into recipe"}
          </button>
          {error ? <p className="text-sm text-terra">{error}</p> : null}
        </div>
      ) : null}
    </section>
  );
}
