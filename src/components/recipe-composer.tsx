"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { TimeDialField } from "@/components/time-dial-picker";
import { formatCookTime, formatServings, visibleRecipeTags, withQuickMealTag } from "@/lib/cook-time";
import { DictatePanel } from "@/components/dictate";
import { NotesPanel } from "@/components/notes-panel";
import { SocialImportPanel } from "@/components/social-import";
import { PhotoImportPanel } from "@/components/photo-import";
import { ArrowDownIcon, ArrowUpIcon, CheckIcon, ChevronIcon, CitrusIcon, ImageIcon, LinkIcon, ListIcon, MicIcon, PlayIcon, PlusIcon, StepsIcon, TimerIcon, TrashIcon } from "@/components/icons";
import { StepFrameControl } from "@/components/step-frame";
import { clampFocal } from "@/lib/focal";
import { isVideoFile } from "@/lib/media-type";
import { compressPhoto, uploadPhoto, uploadVideo } from "@/lib/photos";
import { MediaEditor, MediaReview } from "@/components/media-editor";
import { emptyEdits, type MediaEdits } from "@/lib/media-edits";
import { createPortal } from "react-dom";
import { MediaPicker, type DraftSlide } from "@/components/media-picker";
import { catalogByTab, CATALOG_TABS, searchCatalog, type CatalogItem } from "@/lib/catalog";
import { act } from "@/lib/client";
import type { OrganizedRecipe } from "@/lib/dictate";

type Difficulty = "easy" | "medium" | "chef";
type IngredientRow = { id: string; amount: string; unit: string; name: string; note: string; group: string };
type StepMedia = { url: string; kind: "image" | "video"; focalX?: number; focalY?: number };
type StepRow = { id: string; title: string; body: string; note: string; minutes: string; seconds: string; clips: StepMedia[] };

export type RecipeDraft = {
  title: string;
  description: string;
  coverUrl: string;
  prepMinutes: number;
  cookMinutes: number;
  servings: number;
  difficulty?: Difficulty | null;
  tags: string;
  ingredients: { amount: string; unit: string; name: string; note: string; group?: string }[];
  steps: { title?: string; body: string; note?: string; minutes: string; seconds: string; videoUrl?: string; clips?: StepMedia[] }[];
  forkedFromId: string | null;
  attribution: { username: string; title: string; slug: string } | null;
  media?: { url: string; kind: "image" | "video" }[];
  slug?: string;
  visibility?: "public" | "private";
  imported?: boolean;
  originalRecipe?: boolean;
  sourceUrl?: string;
  sourceCreatorName?: string;
  sourcePlatform?: string;
};

const AMOUNTS = ["¼", "½", "¾", "1", "1½", "2", "3", "4"];
const UNITS = ["tsp", "tbsp", "cup", "oz", "lb", "cloves", "whole", "pinch", "to taste", "g", "ml", "slice", "bunch"];
const PREPS = ["diced", "minced", "sliced", "chopped", "zested", "melted", "room temp", "halved"];
const STEP_TIMERS = [2, 5, 10, 15, 20, 30];
const TAGS = [
  ["weeknight", "Weeknight"],
  ["spicy", "Spicy"],
  ["florida citrus", "Citrus"],
  ["seafood", "Seafood"],
  ["high protein", "High Protein"],
  ["vegetarian", "Vegetarian"],
  ["gluten-free", "Gluten-Free"],
  ["date night", "Date Night"],
  ["grill", "Grill"],
  ["one-pan", "One-Pan"],
] as const;
const ACTIONS: { label: string; body: string; minutes: string }[] = [
  { label: "Prep & chop", body: "Prep and chop the vegetables.", minutes: "5" },
  { label: "Preheat oven", body: "Preheat the oven.", minutes: "10" },
  { label: "Heat skillet", body: "Heat a skillet over medium-high heat.", minutes: "" },
  { label: "Sauté aromatics", body: "Sauté the aromatics until fragrant.", minutes: "3" },
  { label: "Sear protein", body: "Sear the protein until deeply browned.", minutes: "8" },
  { label: "Simmer & reduce", body: "Simmer until the sauce reduces and coats a spoon.", minutes: "10" },
  { label: "Toss & combine", body: "Toss everything together until evenly coated.", minutes: "" },
  { label: "Rest & garnish", body: "Rest, then garnish and serve.", minutes: "5" },
];
const TWEAKS = ["Extra Calabrian chili", "Grain bowl format", "Milder heat", "More citrus"];

const TEMPLATES: {
  label: string;
  title: string;
  prep: number;
  cook: number;
  servings: number;
  difficulty: Difficulty;
  tags: string[];
  steps: { body: string; minutes: string }[];
}[] = [
  {
    label: "Weeknight Skillet",
    title: "Weeknight skillet",
    prep: 10,
    cook: 20,
    servings: 4,
    difficulty: "easy",
    tags: ["weeknight", "one-pan"],
    steps: [
      { body: "Prep and chop the vegetables.", minutes: "5" },
      { body: "Heat a skillet over medium-high heat.", minutes: "" },
      { body: "Sear the protein until browned.", minutes: "8" },
      { body: "Toss everything together and finish with herbs.", minutes: "" },
    ],
  },
  {
    label: "Sheet Pan",
    title: "Sheet pan supper",
    prep: 15,
    cook: 25,
    servings: 4,
    difficulty: "easy",
    tags: ["weeknight", "one-pan"],
    steps: [
      { body: "Preheat the oven.", minutes: "10" },
      { body: "Toss everything with oil, salt, and pepper on a sheet pan.", minutes: "" },
      { body: "Roast until the edges caramelize.", minutes: "25" },
    ],
  },
  {
    label: "Pasta Night",
    title: "Pasta night",
    prep: 10,
    cook: 15,
    servings: 4,
    difficulty: "easy",
    tags: ["weeknight"],
    steps: [
      { body: "Boil the pasta in well-salted water.", minutes: "10" },
      { body: "Build the sauce in a skillet.", minutes: "8" },
      { body: "Toss the pasta with the sauce and a splash of pasta water.", minutes: "" },
    ],
  },
  {
    label: "Grain Bowl",
    title: "Grain bowl",
    prep: 15,
    cook: 20,
    servings: 2,
    difficulty: "easy",
    tags: ["high protein", "weeknight"],
    steps: [
      { body: "Cook the grain.", minutes: "15" },
      { body: "Sear or roast the protein.", minutes: "10" },
      { body: "Assemble the bowl and finish with herbs and citrus.", minutes: "" },
    ],
  },
  {
    label: "Grill",
    title: "Grill night",
    prep: 15,
    cook: 15,
    servings: 4,
    difficulty: "medium",
    tags: ["grill"],
    steps: [
      { body: "Heat the grill.", minutes: "10" },
      { body: "Season the protein and grill, turning once.", minutes: "10" },
      { body: "Rest, then slice and garnish.", minutes: "5" },
    ],
  },
  {
    label: "Sauce / Marinade",
    title: "House marinade",
    prep: 10,
    cook: 0,
    servings: 4,
    difficulty: "easy",
    tags: ["weeknight"],
    steps: [
      { body: "Whisk the marinade until it tastes bright and salty.", minutes: "" },
      { body: "Toss it with the protein and let it sit.", minutes: "20" },
    ],
  },
  { label: "Blank", title: "", prep: 15, cook: 20, servings: 4, difficulty: "easy", tags: [], steps: [] },
];

export function RecipeForm({ draft, challengeOpen, editing = false, initialImport = "" }: { draft: RecipeDraft; challengeOpen: boolean; editing?: boolean; initialImport?: string }) {
  const router = useRouter();
  const seq = useRef(1);
  const quickRef = useRef<HTMLInputElement>(null);
  const quickToken = useRef(0);
  const stepRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const nameRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [title, setTitle] = useState(draft.title);
  const [description, setDescription] = useState(draft.description);
  const [slides, setSlides] = useState<DraftSlide[]>(() =>
    draft.media?.length ? draft.media : draft.coverUrl ? [{ url: draft.coverUrl, kind: "image" }] : [],
  );
  const [prep, setPrep] = useState(draft.prepMinutes);
  const [cook, setCook] = useState(draft.cookMinutes);
  const [servings, setServings] = useState(draft.servings || 4);
  const [difficulty, setDifficulty] = useState<Difficulty>(draft.difficulty ?? "easy");
  const [tags, setTags] = useState<string[]>(() => visibleRecipeTags(splitTags(draft.tags)));
  const [customTag, setCustomTag] = useState("");
  const [challenge, setChallenge] = useState(false);
  const [tweaks, setTweaks] = useState<string[]>([]);
  const [ingredients, setIngredients] = useState<IngredientRow[]>(() => rowsFrom(draft.ingredients, "ing"));
  const [steps, setSteps] = useState<StepRow[]>(() => stepRowsFrom(draft.steps, "step"));
  const [activeStep, setActiveStep] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [section, setSection] = useState<"basics" | "ingredients" | "steps">("basics");
  const [speakOpen, setSpeakOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [socialOpen, setSocialOpen] = useState(initialImport === "link");
  const [photoOpen, setPhotoOpen] = useState(initialImport === "photo");
  const [organized, setOrganized] = useState("");
  const [ingredientQuery, setIngredientQuery] = useState("");
  const [pantryTab, setPantryTab] = useState<(typeof CATALOG_TABS)[number]["id"]>("popular");
  const [stepDraft, setStepDraft] = useState("");
  const [aiParsed, setAiParsed] = useState(false);
  const [quantitiesConfirmed, setQuantitiesConfirmed] = useState(false);
  const [imported, setImported] = useState(Boolean(draft.imported));
  const [originalRecipe, setOriginalRecipe] = useState(Boolean(draft.originalRecipe));
  const [visibility, setVisibility] = useState<"public" | "private">(draft.visibility ?? (draft.imported ? "private" : "public"));
  const [sourceUrl, setSourceUrl] = useState(draft.sourceUrl ?? "");
  const [sourceCreatorName, setSourceCreatorName] = useState(draft.sourceCreatorName ?? "");
  const [sourcePlatform, setSourcePlatform] = useState(draft.sourcePlatform ?? "");

  function nextId(prefix: string) {
    seq.current += 1;
    return `${prefix}-${seq.current}`;
  }

  function blankLists() {
    return ingredients.every((item) => !item.name && !item.amount) && steps.every((step) => !step.body);
  }

  function applyTemplate(template: (typeof TEMPLATES)[number]) {
    const fresh = blankLists();
    if (!title.trim() || fresh) setTitle(template.title);
    setPrep(template.prep);
    setCook(template.cook);
    setServings(template.servings);
    setDifficulty(template.difficulty);
    if (fresh || template.label === "Blank") setTags(template.tags);
    if (!fresh && template.label !== "Blank") return;
    setIngredients(
      template.label === "Blank"
        ? [{ id: nextId("ing"), amount: "", unit: "", name: "", note: "", group: "" }]
        : [
            { id: nextId("ing"), amount: "2", unit: "tbsp", name: "Olive oil", note: "", group: "" },
            { id: nextId("ing"), amount: "1", unit: "tsp", name: "Kosher salt", note: "", group: "" },
          ],
    );
    setSteps(
      template.steps.length
        ? template.steps.map((step) => ({ id: nextId("step"), title: "", body: step.body, note: "", minutes: step.minutes, seconds: "", clips: [] }))
        : [{ id: nextId("step"), title: "", body: "", note: "", minutes: "", seconds: "", clips: [] }],
    );
  }

  function addIngredient(partial: Omit<IngredientRow, "id">, focusRow = true, replaceBlank = true) {
    const row = { ...partial, id: nextId("ing") };
    setIngredients((list) => {
      const onlyBlank = replaceBlank && list.length === 1 && !list[0].name && !list[0].amount;
      return onlyBlank ? [row] : [...list, row];
    });
    if (focusRow) window.setTimeout(() => nameRefs.current[row.id]?.focus(), 40);
    return row.id;
  }

  function addCatalogIngredient(item: CatalogItem, focus: "row" | "quick" = "row") {
    addIngredient({ amount: item.amount, unit: item.unit, name: item.name, note: item.note, group: ingredients.at(-1)?.group ?? "" }, focus === "row");
    if (focus === "quick") focusQuick();
  }

  function commitIngredientQuery() {
    const typed = ingredientQuery.trim();
    if (!typed) {
      addIngredient({ amount: "", unit: "", name: "", note: "", group: ingredients.at(-1)?.group ?? "" });
      return;
    }
    const exact = searchCatalog(typed, 8).find((item) => item.name.toLowerCase() === typed.toLowerCase());
    if (exact) addCatalogIngredient(exact, "quick");
    else addIngredient({ amount: "", unit: "", name: typed, note: "", group: ingredients.at(-1)?.group ?? "" }, false);
    setIngredientQuery("");
    focusQuick();
  }

  function focusQuick() {
    const token = ++quickToken.current;
    window.setTimeout(() => {
      if (token !== quickToken.current) return;
      quickRef.current?.focus();
    }, 50);
  }

  function addStep(partial: { body: string; minutes: string }, replaceBlank = true) {
    const row = { id: nextId("step"), title: "", body: partial.body, note: "", minutes: partial.minutes, seconds: "", clips: [] };
    setSteps((list) => {
      const onlyBlank = replaceBlank && list.length === 1 && !list[0].body;
      return onlyBlank ? [row] : [...list, row];
    });
    setActiveStep(row.id);
    window.setTimeout(() => stepRefs.current[row.id]?.focus(), 0);
  }

  function commitStepDraft() {
    const body = stepDraft.trim();
    const minutes = body.match(/(\d+)\s*(?:minutes|minute|mins|min)\b/i)?.[1] ?? "";
    addStep({ body, minutes }, false);
    setStepDraft("");
  }

  function patchIngredient(id: string, patch: Partial<IngredientRow>) {
    setIngredients((list) => list.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function patchStep(id: string, patch: Partial<StepRow>) {
    setSteps((list) => list.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function insertIngredient(stepId: string, name: string) {
    const el = stepRefs.current[stepId];
    setSteps((list) =>
      list.map((step) => {
        if (step.id !== stepId) return step;
        const start = el?.selectionStart ?? step.body.length;
        const end = el?.selectionEnd ?? start;
        const prefix = start > 0 && step.body[start - 1] !== " " ? " " : "";
        return { ...step, body: `${step.body.slice(0, start)}${prefix}${name}${step.body.slice(end)}` };
      }),
    );
  }

  const [undoDraft, setUndoDraft] = useState<null | {
    title: string;
    description: string;
    prep: number;
    cook: number;
    servings: number;
    difficulty: Difficulty;
    tags: string[];
    ingredients: IngredientRow[];
    steps: StepRow[];
  }>(null);

  function applyOrganized(recipe: OrganizedRecipe, source: "ai" | "local", nextDifficulty?: Difficulty) {
    setUndoDraft({ title, description, prep, cook, servings, difficulty, tags, ingredients, steps });
    if (recipe.title && recipe.title !== "Untitled recipe") setTitle(recipe.title);
    if (recipe.description) setDescription(recipe.description);
    setPrep(recipe.prep);
    setCook(recipe.cook);
    setServings(recipe.servings);
    if (nextDifficulty) setDifficulty(nextDifficulty);
    if (recipe.tags.length) setTags(visibleRecipeTags(recipe.tags));
    if (recipe.ingredients.length) setIngredients(recipe.ingredients.map((item) => ({ ...item, group: item.group ?? "", id: nextId("ing") })));
    if (recipe.steps.length) {
      const rows = recipe.steps.map((step) => ({ id: nextId("step"), title: step.title ?? "", body: step.body, note: step.note ?? "", minutes: step.minutes, seconds: "", clips: [] }));
      setSteps(rows);
      setActiveStep(rows[0]?.id ?? null);
    }
    const ingredientCount = recipe.ingredients.length;
    const stepCount = recipe.steps.length;
    setOrganized(`Organized: ${recipe.title || "recipe"}, ${ingredientCount} ingredients, ${stepCount} steps${source === "ai" ? "" : ""}`);
    setAiParsed(true);
    setQuantitiesConfirmed(false);
    setError("");
  }

  function undoOrganized() {
    if (!undoDraft) return;
    setTitle(undoDraft.title);
    setDescription(undoDraft.description);
    setPrep(undoDraft.prep);
    setCook(undoDraft.cook);
    setServings(undoDraft.servings);
    setDifficulty(undoDraft.difficulty);
    setTags(undoDraft.tags);
    setIngredients(undoDraft.ingredients);
    setSteps(undoDraft.steps);
    setUndoDraft(null);
    setOrganized("");
  }

  const namedIngredients = ingredients.filter((item) => item.name.trim());
  const readySteps = steps.filter((step) => step.body.trim());
  const photoOptional = visibility === "private" || imported;
  const ready = title.trim().length >= 3 && (slides.length > 0 || photoOptional) && namedIngredients.length > 0 && readySteps.length > 0 && (!aiParsed || quantitiesConfirmed);
  const stepIndex = section === "basics" ? 0 : section === "ingredients" ? 1 : 2;
  const stepReady = [title.trim().length >= 3 || slides.length > 0, namedIngredients.length > 0, readySteps.length > 0];
  const publishLabel = pending ? "Saving…" : editing ? "Save Changes" : draft.forkedFromId ? "Publish Remix" : "Publish Recipe";

  function go(next: "basics" | "ingredients" | "steps") {
    setMenu(null);
    setSection(next);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready) {
      setError(aiParsed && !quantitiesConfirmed ? "Confirm the quantities before saving." : photoOptional ? "Add a title, at least one ingredient, and one step." : "Add a title, a cover, at least one ingredient, and one step.");
      return;
    }
    setPending(true);
    setError("");
    try {
      const result = (await act({
        type: editing ? "updateRecipe" : "createRecipe",
        slug: draft.slug,
        title,
        description,
        coverUrl: slides.find((slide) => slide.kind === "image")?.url ?? slides[0]?.url ?? "",
        media: slides,
        prepMinutes: prep,
        cookMinutes: cook,
        servings,
        difficulty,
        tags: withQuickMealTag(tags, prep, cook).join(", "),
        tweaks: tweaks.join(", "),
        enterChallenge: challenge,
        ingredients: namedIngredients.map(({ amount, unit, name, note, group }) => ({ amount, unit, name, note, group })),
        steps: readySteps.map((step) => ({
          title: step.title,
          body: step.body,
          note: step.note,
          timerSeconds: timerSeconds(step),
          clips: step.clips.map((clip) => ({ ...clip, focalX: clampFocal(clip.focalX), focalY: clampFocal(clip.focalY) })),
          videoUrl: step.clips[0]?.url ?? "",
        })),
        forkedFromId: draft.forkedFromId,
        visibility,
        imported,
        originalRecipe,
        sourceUrl,
        sourceCreatorName,
        sourcePlatform,
        aiParsed,
        quantitiesConfirmed,
      })) as { slug?: string };
      router.push(result.slug ? `/recipes/${result.slug}` : "/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish that recipe.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 pb-40">
      {menu ? (
        <button type="button" className="fixed inset-0 z-30 cursor-default" aria-label="Close menu" onClick={() => setMenu(null)} />
      ) : null}
      {draft.attribution ? (
        <p className="rounded-2xl border border-line bg-paper px-4 py-3 text-sm">
          Remixing{" "}
          <Link href={`/recipes/${draft.attribution.slug}`} className="font-semibold text-terra">
            {draft.attribution.title} by @{draft.attribution.username}
          </Link>
        </p>
      ) : null}

      <div className="sticky top-0 z-20 -mx-1 bg-bg/95 px-1 py-2 backdrop-blur">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Step {stepIndex + 1} of 3</p>
        <div className="mt-2 flex items-center">
          {(
            [
              ["basics", "Basics"],
              ["ingredients", "Ingredients"],
              ["steps", "Steps"],
            ] as const
          ).map(([id, label], index) => {
            const done = stepReady[index] && stepIndex > index;
            const current = section === id;
            return (
              <div key={id} className={`flex items-center ${index < 2 ? "flex-1" : ""}`}>
                <button type="button" onClick={() => go(id)} className="flex items-center gap-1.5" aria-current={current ? "step" : undefined}>
                  <span className={`grid h-7 w-7 place-items-center rounded-full text-xs font-semibold ${current || done ? "bg-terra text-white" : "bg-chip text-muted"}`}>
                    {done ? <CheckIcon size={14} /> : index + 1}
                  </span>
                  <span className={`text-xs font-semibold ${current ? "text-ink" : "text-muted"}`}>{label}</span>
                </button>
                {index < 2 ? <span className="mx-2 h-1 min-w-4 flex-1 rounded-full bg-line"><span className="block h-full rounded-full bg-terra" style={{ width: stepIndex > index ? "100%" : "0%" }} /></span> : null}
              </div>
            );
          })}
        </div>
      </div>

      <div className={section === "basics" ? "space-y-5" : "hidden"}>
      {editing ? null : (
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
          {TEMPLATES.map((template) => (
            <button key={template.label} type="button" className="tap shrink-0 rounded-full bg-chip px-3 py-2 text-sm font-semibold" onClick={() => applyTemplate(template)}>
              {template.label}
            </button>
          ))}
        </div>
      )}

      <section>
        <SectionEyebrow icon={<MicIcon size={14} />} label="Quick Import" />
        <div className="rounded-[20px] bg-paper p-3">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="inline-flex min-w-[9.5rem] flex-1 items-center justify-center gap-2 rounded-full bg-chip px-3 py-2.5 text-sm font-semibold" onClick={() => { setSpeakOpen(true); setNotesOpen(false); setSocialOpen(false); setPhotoOpen(false); }}>
              <MicIcon size={16} /> Speak a Recipe
            </button>
            <button type="button" className="inline-flex min-w-[9.5rem] flex-1 items-center justify-center gap-2 rounded-full bg-chip px-3 py-2.5 text-sm font-semibold" onClick={() => { setNotesOpen(true); setSpeakOpen(false); setSocialOpen(false); setPhotoOpen(false); }}>
              Paste Notes
            </button>
            <button type="button" className="inline-flex min-w-[9.5rem] flex-1 items-center justify-center gap-2 rounded-full bg-chip px-3 py-2.5 text-sm font-semibold" onClick={() => { setSocialOpen(true); setSpeakOpen(false); setNotesOpen(false); setPhotoOpen(false); }}>
              <LinkIcon size={16} /> Paste a link
            </button>
            <button type="button" className="inline-flex min-w-[9.5rem] flex-1 items-center justify-center gap-2 rounded-full bg-chip px-3 py-2.5 text-sm font-semibold" onClick={() => { setPhotoOpen(true); setSpeakOpen(false); setNotesOpen(false); setSocialOpen(false); }}>
              Snap a photo
            </button>
          </div>
          {speakOpen ? <div className="mt-3"><DictatePanel hideTrigger open={speakOpen} onOpenChange={setSpeakOpen} onOrganize={applyOrganized} /></div> : null}
          {notesOpen ? <div className="mt-3"><NotesPanel hideTrigger open={notesOpen} onOpenChange={setNotesOpen} onOrganize={(recipe, source) => applyOrganized(recipe, source, recipe.difficulty)} /></div> : null}
          {socialOpen ? (
            <div className="mt-3">
              <SocialImportPanel
                onOrganize={(recipe, source, meta) => {
                  applyOrganized(recipe, source, recipe.difficulty);
                  const original = Boolean(meta?.originalRecipe);
                  setOriginalRecipe(original);
                  setImported(!original);
                  setVisibility(original ? "public" : "private");
                  setSourceUrl(meta?.sourceUrl ?? "");
                  setSourceCreatorName(meta?.sourceCreatorName ?? "");
                  setSourcePlatform(meta?.sourcePlatform ?? "");
                }}
                onUseNotes={() => {
                  setSocialOpen(false);
                  setNotesOpen(true);
                }}
              />
            </div>
          ) : null}
          {photoOpen ? (
            <div className="mt-3">
              <PhotoImportPanel onOrganize={(recipe, source) => applyOrganized(recipe, source, recipe.difficulty)} />
            </div>
          ) : null}
          {organized ? (
            <p className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-chip px-4 py-3 text-sm text-ink">
              <span>{organized}</span>
              {undoDraft ? (
                <button type="button" className="font-semibold text-terra" onClick={undoOrganized}>
                  Undo
                </button>
              ) : null}
            </p>
          ) : null}
        </div>
      </section>

      <section>
        <SectionEyebrow icon={<PlayIcon size={14} />} label="Photos & Video" hint={slides.length ? `${slides.length} added` : "Cover first"} />
        <div className="rounded-[20px] bg-paper p-3">
          <MediaPicker slides={slides} onChange={setSlides} />
          {photoOptional ? <p className="mt-2 text-sm text-muted">Private imports can save without a photo. A warm type cover is used until you add one.</p> : null}
        </div>
      </section>

      <section className="rounded-[20px] border border-line bg-paper px-4 py-3">
        <p className="text-sm font-semibold">{visibility === "private" ? "Private in your Cookbook" : "Public recipe"}</p>
        <p className="mt-1 text-sm text-muted">
          {originalRecipe
            ? "Your original Reel or TikTok can publish as a public recipe after you confirm the quantities."
            : imported
              ? "Imports default to private in your Cookbook. Only you can open this recipe until you share it."
              : "Public recipes can appear on Home, Search, and your profile. Private recipes stay in your Cookbook."}
        </p>
        <button type="button" className="btn btn-ghost mt-3" onClick={() => setVisibility((value) => (value === "private" ? "public" : "private"))}>
          {visibility === "private" ? "Make public" : "Keep private"}
        </button>
      </section>

      <section>
        <SectionEyebrow icon={<ListIcon size={14} />} label="Recipe Details" />
        <div className="rounded-[20px] bg-paper px-4 py-3">
          <label className="block" htmlFor="recipe-title">
            <span className="sr-only">Title</span>
            <input id="recipe-title" className="w-full bg-transparent font-display text-4xl leading-tight outline-none placeholder:text-muted" value={title} maxLength={100} onChange={(event) => setTitle(event.target.value)} placeholder="Name the dish" />
          </label>
          <div className="my-3 h-px" style={{ background: "var(--hairline)" }} />
          <label className="block" htmlFor="recipe-description">
            <span className="sr-only">The story, if you want one</span>
            <textarea id="recipe-description" className="min-h-16 w-full resize-none bg-transparent font-display text-lg italic leading-snug outline-none placeholder:text-muted" maxLength={2000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="The story, if you want one" />
          </label>
        </div>
      </section>

      <section>
        <SectionEyebrow icon={<TimerIcon size={14} />} label="Cooking Details" />
        <div className="space-y-3 rounded-[20px] bg-paper p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <TimeDialField label="Prep Time" value={prep} onChange={setPrep} />
            <TimeDialField label="Cook Time" value={cook} onChange={setCook} />
          </div>
          <div className="flex flex-col gap-1 rounded-[18px] bg-chip px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <span>
              <span className="block text-sm font-semibold">Total Time</span>
              <span className="mt-0.5 block text-xs text-muted">Prep plus cook</span>
            </span>
            <span className={`whitespace-nowrap font-display text-2xl leading-none ${prep + cook > 0 ? "text-ink" : "text-muted"}`}>{formatCookTime(prep + cook)}</span>
          </div>
          <div className="rounded-[18px] bg-chip px-4 py-3">
            <p className="text-sm font-semibold">Servings</p>
            <p className="mt-0.5 text-xs text-muted">How many people this feeds</p>
            <div className="mt-3 inline-flex items-center gap-2">
              <Stepper label="Fewer servings" onClick={() => setServings((value) => Math.max(1, value - 1))} />
              <span className="min-w-[7.5rem] text-center font-display text-2xl leading-none">{formatServings(servings)}</span>
              <Stepper label="More servings" onClick={() => setServings((value) => Math.min(50, value + 1))} />
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold">Difficulty</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(
                [
                  ["easy", "Easy"],
                  ["medium", "Medium"],
                  ["chef", "Chef Level"],
                ] as const
              ).map(([value, label]) => (
                <button key={value} type="button" className={`tap rounded-full px-2 py-2 text-sm font-semibold ${difficulty === value ? "bg-ink text-white" : "bg-chip"}`} onClick={() => setDifficulty(value)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold">Cuisine and tags</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {TAGS.map(([value, label]) => (
                <button key={value} type="button" className={`tap rounded-full px-3 py-1.5 text-sm font-semibold ${tags.includes(value) ? "bg-ink text-white" : "bg-chip"}`} onClick={() => toggleTag(value)}>
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input className="field" value={customTag} placeholder="Custom tag" maxLength={24} onChange={(event) => setCustomTag(event.target.value)} />
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  const tag = customTag.trim().toLowerCase();
                  if (tag !== "under 30m" && /^[a-z0-9][a-z0-9 -]{0,22}$/.test(tag)) toggleTag(tag);
                  setCustomTag("");
                }}
              >
                Add
              </button>
            </div>
            {challengeOpen ? (
              <button type="button" aria-pressed={challenge} className={`tap mt-3 inline-flex w-full items-center gap-2 rounded-2xl px-4 py-3 text-left font-semibold ${challenge ? "bg-terra text-white" : "bg-chip"}`} onClick={() => setChallenge((on) => !on)}>
                <CitrusIcon size={16} /> {challenge ? "In the Weekly Ingredient Challenge" : "Enter the Weekly Ingredient Challenge"}
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {draft.forkedFromId ? (
        <section>
          <SectionEyebrow label="What changed?" />
          <div className="rounded-[20px] bg-paper p-4">
            <div className="flex flex-wrap gap-2">
              {TWEAKS.map((label) => (
                <button key={label} type="button" className={`tap rounded-full px-3 py-1.5 text-sm font-semibold ${tweaks.includes(label) ? "bg-[#FFF4DE] text-[#8A5A00]" : "bg-chip"}`} onClick={() => setTweaks((list) => (list.includes(label) ? list.filter((item) => item !== label) : [...list, label].slice(0, 3)))}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>
      ) : null}
      </div>

      <section className={section === "ingredients" ? "space-y-4" : "hidden"}>
        <SectionEyebrow icon={<ListIcon size={14} />} label="Ingredients" hint={`${namedIngredients.length} added · Amounts are optional`} />
        <div className="space-y-3 rounded-[20px] bg-paper p-3">
        <div className={`relative ${menu === "quick" ? "z-40" : ""}`}>
          <input
            ref={quickRef}
            aria-label="Type any ingredient"
            className="field"
            placeholder="Type any ingredient..."
            value={ingredientQuery}
            onChange={(event) => {
              quickToken.current += 1;
              setIngredientQuery(event.target.value);
              setMenu(event.target.value.trim() ? "quick" : null);
            }}
            onFocus={() => {
              if (ingredientQuery.trim()) setMenu("quick");
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                quickToken.current += 1;
                setMenu(null);
                return;
              }
              if (event.key !== "Enter") return;
              event.preventDefault();
              commitIngredientQuery();
            }}
          />
          {menu === "quick" && ingredientQuery.trim() ? (
            <ul className="absolute z-40 mt-1 max-h-56 w-full overflow-auto rounded-2xl border border-line bg-white p-1 shadow-lg">
              {searchCatalog(ingredientQuery).map((item) => (
                <li key={item.name}>
                  <button
                    type="button"
                    className="w-full rounded-xl px-3 py-2 text-left text-sm"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      addCatalogIngredient(item, "quick");
                      setIngredientQuery("");
                      setMenu(null);
                    }}
                  >
                    {item.name}
                  </button>
                </li>
              ))}
              {searchCatalog(ingredientQuery).every((item) => item.name.toLowerCase() !== ingredientQuery.trim().toLowerCase()) ? (
                <li>
                  <button
                    type="button"
                    className="w-full rounded-xl px-3 py-2 text-left text-sm font-semibold"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => commitIngredientQuery()}
                  >
                    {`Use "${ingredientQuery.trim()}"`}
                  </button>
                </li>
              ) : null}
            </ul>
          ) : null}
        </div>
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
          {CATALOG_TABS.map((tab) => (
            <button key={tab.id} type="button" aria-pressed={pantryTab === tab.id} className={`tap shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${pantryTab === tab.id ? "bg-ink text-white" : "bg-white"}`} onClick={() => setPantryTab(tab.id)}>
              {tab.label}
            </button>
          ))}
        </div>
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
          {catalogByTab(pantryTab).map((item) => (
            <button key={item.name} type="button" className="tap shrink-0 rounded-full bg-white px-3 py-1.5 text-sm font-semibold" onClick={() => addCatalogIngredient(item)}>
              {item.name}
            </button>
          ))}
        </div>
        {ingredients.map((item, index) => (
          <article key={item.id} data-row-kind="ingredient" data-row-id={item.id} className="rounded-[18px] bg-chip p-3">
            {item.group && item.group !== ingredients[index - 1]?.group ? (
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">{item.group}</p>
            ) : null}
            <div className="flex items-start gap-2">
              <DragHandle label="Reorder ingredient" kind="ingredient" id={item.id} onReorder={setIngredients} />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-[5.5rem_6.5rem_1fr_7rem]">
                  <Picker label="Amount" value={item.amount || "No amount"} open={menu === `amt:${item.id}`} onOpen={() => setMenu(menu === `amt:${item.id}` ? null : `amt:${item.id}`)}>
                    <button type="button" className="mb-1 w-full rounded-xl px-2 py-2 text-left text-sm font-semibold text-muted" onClick={() => { patchIngredient(item.id, { amount: "" }); setMenu(null); }}>
                      No amount
                    </button>
                    <div className="grid grid-cols-4 gap-1">
                      {AMOUNTS.map((amount) => (
                        <button key={amount} type="button" className="rounded-xl bg-chip px-2 py-2 text-sm font-semibold" onClick={() => { patchIngredient(item.id, { amount }); setMenu(null); }}>
                          {amount}
                        </button>
                      ))}
                    </div>
                    <input className="field mt-2" inputMode="decimal" placeholder="Custom" value={AMOUNTS.includes(item.amount) ? "" : item.amount} onChange={(event) => patchIngredient(item.id, { amount: event.target.value })} />
                  </Picker>
                  <Picker label="Unit" value={item.unit || "No unit"} open={menu === `unit:${item.id}`} onOpen={() => setMenu(menu === `unit:${item.id}` ? null : `unit:${item.id}`)}>
                    <button type="button" className="mb-1 w-full rounded-xl px-2 py-2 text-left text-sm font-semibold text-muted" onClick={() => { patchIngredient(item.id, { unit: "" }); setMenu(null); }}>
                      No unit
                    </button>
                    <div className="grid max-h-48 grid-cols-2 gap-1 overflow-auto">
                      {UNITS.map((unit) => (
                        <button key={unit} type="button" className="rounded-xl bg-chip px-2 py-2 text-sm font-semibold" onClick={() => { patchIngredient(item.id, { unit }); setMenu(null); }}>
                          {unit}
                        </button>
                      ))}
                    </div>
                  </Picker>
                  <div className={`relative col-span-2 sm:col-span-1 ${menu === `name:${item.id}` ? "z-40" : ""}`}>
                    <input
                      ref={(node) => {
                        nameRefs.current[item.id] = node;
                      }}
                      aria-label="Ingredient name"
                      className="field"
                      placeholder="Ingredient"
                      value={item.name}
                      onChange={(event) => {
                        patchIngredient(item.id, { name: event.target.value });
                        setMenu(`name:${item.id}`);
                      }}
                      onFocus={() => {
                        if (item.name.trim()) setMenu(`name:${item.id}`);
                      }}
                      onKeyDown={(event) => {
                        if (event.key !== "Enter" || !item.name.trim()) return;
                        event.preventDefault();
                        setMenu(null);
                        addIngredient({ amount: "", unit: "", name: "", note: "", group: item.group });
                      }}
                    />
                    {menu === `name:${item.id}` && item.name.trim() ? (
                      <ul className="absolute z-40 mt-1 max-h-40 w-full overflow-auto rounded-2xl border border-line bg-white p-1 shadow-lg">
                        {searchCatalog(item.name).map((match) => (
                          <li key={match.name}>
                            <button type="button" className="w-full rounded-xl px-2 py-1.5 text-left text-sm" onMouseDown={(event) => event.preventDefault()} onClick={() => { patchIngredient(item.id, { name: match.name, amount: item.amount || match.amount, unit: item.unit || match.unit, note: item.note || match.note }); setMenu(null); }}>
                              {match.name}
                            </button>
                          </li>
                        ))}
                        {searchCatalog(item.name).every((match) => match.name.toLowerCase() !== item.name.trim().toLowerCase()) ? (
                          <li>
                            <button type="button" className="w-full rounded-xl px-2 py-1.5 text-left text-sm font-semibold" onMouseDown={(event) => event.preventDefault()} onClick={() => setMenu(null)}>
                              {`Use "${item.name.trim()}"`}
                            </button>
                          </li>
                        ) : null}
                      </ul>
                    ) : null}
                  </div>
                  <Picker label="Prep" value={item.note || "Prep"} open={menu === `prep:${item.id}`} onOpen={() => setMenu(menu === `prep:${item.id}` ? null : `prep:${item.id}`)}>
                    <div className="flex flex-wrap gap-1">
                      {PREPS.map((note) => (
                        <button key={note} type="button" className="rounded-full bg-chip px-2 py-1 text-xs font-semibold" onClick={() => { patchIngredient(item.id, { note }); setMenu(null); }}>
                          {note}
                        </button>
                      ))}
                    </div>
                  </Picker>
                </div>
                <input aria-label="Ingredient group" className="field" placeholder="Group, optional" value={item.group} onChange={(event) => patchIngredient(item.id, { group: event.target.value })} />
                <input aria-label="Ingredient note" className="field" placeholder="Prep, dual unit, or note" value={item.note} onChange={(event) => patchIngredient(item.id, { note: event.target.value })} />
                <div className="flex gap-2 text-xs font-semibold text-muted">
                  <button type="button" aria-label="Move ingredient up" disabled={index === 0} onClick={() => setIngredients((list) => move(list, index, index - 1))}>Up</button>
                  <button type="button" aria-label="Move ingredient down" disabled={index === ingredients.length - 1} onClick={() => setIngredients((list) => move(list, index, index + 1))}>Down</button>
                  <button type="button" onClick={() => setIngredients((list) => [...list.slice(0, index + 1), { ...item, id: nextId("ing") }, ...list.slice(index + 1)])}>Duplicate</button>
                  <button type="button" onClick={() => setIngredients((list) => (list.length === 1 ? list : list.filter((row) => row.id !== item.id)))}>Delete</button>
                  <button type="button" onClick={() => patchIngredient(item.id, { amount: "", unit: "" })}>Clear measure</button>
                </div>
              </div>
            </div>
          </article>
        ))}
        </div>
        <button type="button" className="flex w-full items-center justify-center gap-2 rounded-full bg-ink py-3.5 text-base font-semibold text-white" onClick={() => addIngredient({ amount: "", unit: "", name: "", note: "", group: ingredients.at(-1)?.group ?? "" }, true, false)}>
          <PlusIcon size={22} /> Add Ingredient
        </button>
      </section>

      <section className={section === "steps" ? "space-y-4" : "hidden"}>
        <SectionEyebrow icon={<StepsIcon size={14} />} label="Instructions" hint={`${readySteps.length} added`} />
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
          {ACTIONS.map((action) => (
            <button key={action.label} type="button" className="tap shrink-0 rounded-full bg-paper px-3 py-1.5 text-sm font-semibold" onClick={() => addStep(action)}>
              {action.label}
            </button>
          ))}
        </div>
        {steps.map((step, index) => (
          <article key={step.id} data-row-kind="step" data-row-id={step.id} className="rounded-[18px] bg-paper p-3">
            <div className="flex items-start gap-2">
              <DragHandle label="Reorder step" kind="step" id={step.id} onReorder={setSteps} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-terra text-xs font-semibold text-white">{index + 1}</span>
                  <p className="font-display text-xl">Step {index + 1}</p>
                </div>
                <input aria-label={`Step ${index + 1} title`} className="field mt-2" placeholder="Step title, optional" value={step.title} onChange={(event) => patchStep(step.id, { title: event.target.value })} />
                <textarea
                  ref={(node) => {
                    stepRefs.current[step.id] = node;
                  }}
                  aria-label={`Step ${index + 1}`}
                  className="field mt-2 min-h-24"
                  value={step.body}
                  onFocus={() => setActiveStep(step.id)}
                  onChange={(event) => patchStep(step.id, { body: event.target.value })}
                />
                <input aria-label={`Step ${index + 1} note`} className="field mt-2" placeholder="Note, such as The Science" value={step.note} onChange={(event) => patchStep(step.id, { note: event.target.value })} />
                {activeStep === step.id && namedIngredients.length ? (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {namedIngredients.map((item) => (
                      <button key={item.id} type="button" className="rounded-full bg-chip px-2 py-1 text-xs font-semibold" onPointerDown={(event) => event.preventDefault()} onClick={() => insertIngredient(step.id, item.name)}>
                        {item.name}
                      </button>
                    ))}
                  </div>
                ) : null}
                <div className="no-scrollbar mt-2 flex gap-1 overflow-x-auto">
                  <button type="button" className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${!step.minutes && !step.seconds ? "bg-ink text-white" : "bg-chip"}`} onClick={() => patchStep(step.id, { minutes: "", seconds: "" })}>
                    No timer
                  </button>
                  {STEP_TIMERS.map((minutes) => (
                    <button key={minutes} type="button" className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${step.minutes === String(minutes) && !step.seconds ? "bg-ink text-white" : "bg-chip"}`} onClick={() => patchStep(step.id, { minutes: String(minutes), seconds: "" })}>
                      {minutes}m
                    </button>
                  ))}
                  <input aria-label={`Custom timer for step ${index + 1}`} className="w-16 rounded-full bg-chip px-2 py-1 text-xs" inputMode="numeric" placeholder="min" value={STEP_TIMERS.map(String).includes(step.minutes) ? "" : step.minutes} onChange={(event) => patchStep(step.id, { minutes: event.target.value.replace(/[^\d]/g, "").slice(0, 3), seconds: "" })} />
                </div>
                <div className="mt-3 space-y-2" style={{ borderTop: "1px solid var(--hairline)", paddingTop: "0.75rem" }}>
                  <StepClipField
                    clips={step.clips}
                    onChange={(clips) => patchStep(step.id, { clips })}
                  />
                  <div className="editor-actions">
                    <button type="button" className="editor-btn" aria-label="Move step up" disabled={index === 0} onClick={() => setSteps((list) => move(list, index, index - 1))}>
                      <ArrowUpIcon size={16} /> Up
                    </button>
                    <button type="button" className="editor-btn" aria-label="Move step down" disabled={index === steps.length - 1} onClick={() => setSteps((list) => move(list, index, index + 1))}>
                      <ArrowDownIcon size={16} /> Down
                    </button>
                    <button type="button" className="editor-btn editor-btn-danger" onClick={() => setSteps((list) => (list.length === 1 ? list : list.filter((row) => row.id !== step.id)))}>
                      <TrashIcon size={16} /> Delete step
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </article>
        ))}
        <input
          aria-label="Type a step"
          className="field"
          placeholder="Type a step..."
          value={stepDraft}
          onChange={(event) => setStepDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            commitStepDraft();
          }}
        />
        <button type="button" className="flex w-full items-center justify-center gap-2 rounded-full bg-ink py-3.5 text-base font-semibold text-white" onClick={commitStepDraft}>
          <PlusIcon size={22} /> Add Step
        </button>
      </section>

      {aiParsed ? (
        <section className="rounded-[20px] border border-line bg-paper px-4 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Confirm quantities</p>
          <h2 className="mt-1 font-display text-2xl">Check the parsed amounts</h2>
          <p className="mt-1 text-sm text-muted">Parsed recipes can mix up 1 tbsp and 1 tsp. Confirm every amount, unit, and food-safety step before saving.</p>
          <ul className="mt-3 space-y-1.5 text-sm">
            {namedIngredients.map((item) => (
              <li key={item.id}>
                <span className="font-semibold text-terra">{[item.amount, item.unit].filter(Boolean).join(" ") || "No amount"}</span>
                {" "}{item.name}{item.note ? ` · ${item.note}` : ""}{item.group ? ` · ${item.group}` : ""}
              </li>
            ))}
          </ul>
          <label className="mt-4 flex items-start gap-2 text-sm font-semibold">
            <input type="checkbox" className="mt-1" checked={quantitiesConfirmed} onChange={(event) => setQuantitiesConfirmed(event.target.checked)} />
            I&apos;ve checked the quantities
          </label>
        </section>
      ) : null}

      <div className="h-16" aria-hidden />
      <div className="sticky -bottom-6 z-30 -mx-4 bg-bg px-4 py-2 after:absolute after:inset-x-0 after:top-full after:h-10 after:bg-bg md:bottom-0 md:mx-0 md:rounded-[22px] md:px-3 md:after:hidden relative">
        {error ? <p className="mb-2 text-xs font-semibold text-terra">{error}</p> : null}
        <div className="flex items-center gap-2">
          {section === "basics" ? (
            editing ? (
              <button className="btn btn-ghost" type="submit" disabled={pending || !ready}>
                {publishLabel}
              </button>
            ) : (
              <span className="flex-1" />
            )
          ) : (
            <button type="button" className="btn btn-ghost" onClick={() => go(section === "steps" ? "ingredients" : "basics")}>
              Back
            </button>
          )}
          {section === "basics" ? (
            <button type="button" className="btn btn-primary ml-auto" onClick={() => go("ingredients")}>
              Next: Ingredients
              <ChevronIcon dir="right" size={16} />
            </button>
          ) : null}
          {section === "ingredients" ? (
            <button type="button" className="btn btn-primary ml-auto" onClick={() => go("steps")}>
              Next: Steps
              <ChevronIcon dir="right" size={16} />
            </button>
          ) : null}
          {section === "steps" ? (
            <button className="btn btn-primary ml-auto" type="submit" disabled={pending || !ready}>
              {publishLabel}
            </button>
          ) : null}
        </div>
      </div>
    </form>
  );

  function toggleTag(tag: string) {
    setTags((list) => (list.includes(tag) ? list.filter((item) => item !== tag) : list.length >= 8 ? list : [...list, tag]));
  }
}

function Stepper({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} className="tap grid h-9 w-9 place-items-center rounded-full bg-chip text-lg font-semibold" onClick={onClick}>
      {label.startsWith("Less") || label.startsWith("Fewer") ? "−" : "+"}
    </button>
  );
}

function Picker({ label, value, open, onOpen, children }: { label: string; value: string; open: boolean; onOpen: () => void; children: ReactNode }) {
  return (
    <div className="relative">
      <button type="button" aria-label={label} aria-expanded={open} className="field flex w-full items-center justify-between text-left text-sm" onClick={onOpen}>
        <span className="truncate">{value}</span>
        <span aria-hidden>▾</span>
      </button>
      {open ? (
        <div className="absolute z-40 mt-1 w-56 rounded-2xl border border-line bg-white p-2 shadow-xl">
          {children}
        </div>
      ) : null}
    </div>
  );
}

function DragHandle<T extends { id: string }>({ label, kind, id, onReorder }: { label: string; kind: string; id: string; onReorder: (update: (list: T[]) => T[]) => void }) {
  function onPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    event.preventDefault();
    const handle = event.currentTarget;
    const row = handle.closest<HTMLElement>(`[data-row-kind="${kind}"]`);
    handle.setPointerCapture(event.pointerId);
    if (row) row.style.pointerEvents = "none";
    const move = (ev: PointerEvent) => {
      const hit = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>(`[data-row-kind="${kind}"]`);
      const over = hit?.getAttribute("data-row-id");
      if (!hit || !over || over === id) return;
      const after = ev.clientY > hit.getBoundingClientRect().top + hit.getBoundingClientRect().height / 2;
      onReorder((list) => reorder(list, id, over, after));
    };
    const up = () => {
      if (row) row.style.pointerEvents = "";
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
  }

  return (
    <button type="button" aria-label={label} className="mt-1 grid h-9 w-8 shrink-0 cursor-grab place-items-center rounded-xl bg-chip text-lg active:cursor-grabbing" style={{ touchAction: "none" }} onPointerDown={onPointerDown}>
      ⠿
    </button>
  );
}

function rowsFrom(items: RecipeDraft["ingredients"], prefix: string): IngredientRow[] {
  const source = items.length ? items : [{ amount: "", unit: "", name: "", note: "", group: "" }];
  return source.map((item, index) => ({ ...item, group: item.group ?? "", id: `${prefix}-${index + 1}` }));
}

function stepRowsFrom(items: RecipeDraft["steps"], prefix: string): StepRow[] {
  const source = items.length ? items : [{ title: "", body: "", note: "", minutes: "", seconds: "" }];
  return source.map((item, index) => ({
    title: item.title ?? "",
    body: item.body,
    note: item.note ?? "",
    minutes: item.minutes,
    seconds: item.seconds,
    clips: item.clips?.length
      ? item.clips.map((clip) => ({ ...clip, focalX: clampFocal(clip.focalX), focalY: clampFocal(clip.focalY) }))
      : item.videoUrl
        ? [{ url: item.videoUrl, kind: "video" as const, focalX: 50, focalY: 50 }]
        : [],
    id: `${prefix}-${index + 1}`,
  }));
}

function StepClipField({ clips, onChange }: { clips: StepMedia[]; onChange: (clips: StepMedia[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [review, setReview] = useState<File | null>(null);
  const [editing, setEditing] = useState<File | null>(null);

  async function attach(file: File | undefined) {
    if (!file) return;
    setReview(file);
    if (input.current) input.current.value = "";
  }

  async function uploadEdited(file: File, edits: MediaEdits) {
    setEditing(null);
    setReview(null);
    setBusy(true);
    setError("");
    try {
      if (isVideoFile(file)) {
        const url = await uploadVideo(file, setProgress, edits, "step");
        onChange([...clips, { url, kind: "video", focalX: 50, focalY: 50 }]);
      } else if (file.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) {
        const prepared = await compressPhoto(file);
        const url = await uploadPhoto(prepared, setProgress, edits);
        onChange([...clips, { url, kind: "image", focalX: 50, focalY: 50 }]);
      } else {
        throw new Error("Use a photo or a video.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload that photo or clip.");
    } finally {
      setBusy(false);
    }
  }

  function moveClip(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= clips.length) return;
    const next = clips.slice();
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onChange(next);
  }

  return (
    <div className="mt-2 space-y-2">
      {clips.map((clip, index) => (
        <div key={`${clip.url}-${index}`}>
          <StepFrameControl
            url={clip.url}
            kind={clip.kind}
            focalX={clampFocal(clip.focalX)}
            focalY={clampFocal(clip.focalY)}
            onChange={(next) => onChange(clips.map((item, itemIndex) => (itemIndex === index ? { ...item, ...next } : item)))}
            onRemove={() => onChange(clips.filter((_, item) => item !== index))}
          />
          {clips.length > 1 ? (
            <div className="editor-actions mt-2">
              <button type="button" className="editor-btn" aria-label="Move clip earlier" disabled={index === 0} onClick={() => moveClip(index, -1)}>
                <ArrowUpIcon size={16} /> Earlier clip
              </button>
              <button type="button" className="editor-btn" aria-label="Move clip later" disabled={index === clips.length - 1} onClick={() => moveClip(index, 1)}>
                <ArrowDownIcon size={16} /> Later clip
              </button>
            </div>
          ) : null}
        </div>
      ))}
      <div className="editor-actions">
        <button type="button" className="editor-btn" onClick={() => input.current?.click()} disabled={busy || clips.length >= 8}>
          <ImageIcon size={16} /> Add photo
        </button>
        <button type="button" className="editor-btn" onClick={() => input.current?.click()} disabled={busy || clips.length >= 8}>
          <PlayIcon size={16} /> {busy ? `Uploading ${progress}%` : "Add clip"}
        </button>
      </div>
      {error ? <p className="mt-1 text-sm text-terra">{error}</p> : null}
      <input ref={input} className="sr-only" type="file" accept="image/*,video/*" onChange={(event) => void attach(event.target.files?.[0])} />
      {review && !editing
        ? createPortal(
            <MediaReview file={review} kind={isVideoFile(review) ? "video" : "image"} onCancel={() => setReview(null)} onEdit={() => setEditing(review)} onUse={() => void uploadEdited(review, emptyEdits())} />,
            document.body,
          )
        : null}
      {editing
        ? createPortal(
            <MediaEditor file={editing} kind={isVideoFile(editing) ? "video" : "image"} onCancel={() => setEditing(null)} onDone={(edits) => void uploadEdited(editing, edits)} />,
            document.body,
          )
        : null}
    </div>
  );
}

function splitTags(value: string) {
  return value
    .split(",")
    .map((tag) => tag.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 8);
}

function move<T>(list: T[], from: number, to: number) {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function reorder<T extends { id: string }>(list: T[], id: string, overId: string, after: boolean) {
  const from = list.findIndex((item) => item.id === id);
  if (from < 0) return list;
  const next = list.slice();
  const [item] = next.splice(from, 1);
  let dest = next.findIndex((row) => row.id === overId);
  if (dest < 0) return list;
  if (after) dest += 1;
  next.splice(dest, 0, item);
  return next;
}

function SectionEyebrow({ icon, label, hint }: { icon?: ReactNode; label: string; hint?: string }) {
  return (
    <div className="mb-2 flex items-center gap-2 px-1">
      {icon ? <span className="text-muted">{icon}</span> : null}
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">{label}</p>
      {hint ? <span className="ml-auto rounded-full bg-chip px-2 py-0.5 text-[11px] font-semibold text-muted">{hint}</span> : null}
    </div>
  );
}

function timerSeconds(step: StepRow) {
  if (step.minutes.trim() === "" && step.seconds.trim() === "") return null;
  const minutes = Number(step.minutes || 0);
  const seconds = Number(step.seconds || 0);
  if (!Number.isFinite(minutes) || !Number.isFinite(seconds)) return null;
  return Math.round(minutes) * 60 + Math.round(seconds);
}
