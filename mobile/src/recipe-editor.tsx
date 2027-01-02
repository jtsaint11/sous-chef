import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { ArrowDown, ArrowUp, Check, ChevronRight, ClipboardPaste, Image as ImageIcon, Link, List, ListOrdered, Mic, Timer, Trash2 } from "lucide-react-native";
import { useState } from "react";
import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { api, uploadPhoto, uploadVideo } from "./api";
import { BackButton, useScreenTop } from "./back-button";
import { StepClipField } from "./step-clip";
import { useTheme, fonts } from "./theme";
import { RecipeThumb } from "./thumb";
import type { DraftSlide, Recipe } from "./types";
import { clipsOf } from "./types";
import { Button } from "./ui";
import { MediaEditor, MediaReview, emptyMobileEdits, type MobileEdits } from "./media-editor";
import { hapticLight } from "./haptics";
import { DictateCard } from "./dictate";
import { NotesCard } from "./notes-card";
import { SocialCard } from "./social-card";
import { PhotoCard } from "./photo-card";
import { formatCookTime, formatServings, splitTags, visibleRecipeTags, withQuickMealTag } from "./cook-time";
import { TimeDialField } from "./time-dial-picker";

type Ingredient = { amount: string; unit: string; name: string; note: string; group?: string };
type StepClipDraft = { url: string; kind: "image" | "video"; focalX?: number; focalY?: number };
type StepDraft = { title: string; body: string; note: string; timerSeconds: number | null; clips: StepClipDraft[] };
type Difficulty = "easy" | "medium" | "chef";

export type RecipeEditorValue = {
  title: string;
  description: string;
  prepMinutes: string;
  cookMinutes: string;
  servings: string;
  difficulty: Difficulty;
  tags: string;
  slides: DraftSlide[];
  ingredients: Ingredient[];
  steps: StepDraft[];
  visibility: "public" | "private";
  imported: boolean;
  originalRecipe: boolean;
  sourceUrl: string;
  sourceCreatorName: string;
  sourcePlatform: string;
  aiParsed: boolean;
  quantitiesConfirmed: boolean;
};

export function draftFromRecipe(recipe: Recipe): RecipeEditorValue {
  return {
    title: recipe.title,
    description: recipe.description,
    prepMinutes: String(recipe.prep ?? 0),
    cookMinutes: String(recipe.cook ?? 0),
    servings: String(recipe.servings ?? 4),
    difficulty: recipe.difficulty === "medium" || recipe.difficulty === "chef" ? recipe.difficulty : "easy",
    tags: visibleRecipeTags(recipe.tags).join(", "),
    slides: recipe.media.map((slide) => ({ url: slide.url, kind: slide.kind })),
    visibility: recipe.visibility === "private" ? "private" : "public",
    imported: Boolean(recipe.imported),
    originalRecipe: false,
    sourceUrl: recipe.sourceUrl ?? "",
    sourceCreatorName: recipe.sourceCreatorName ?? "",
    sourcePlatform: recipe.sourcePlatform ?? "",
    aiParsed: false,
    quantitiesConfirmed: true,
    ingredients: recipe.ingredients.length ? recipe.ingredients.map((item) => ({ ...item, group: item.group ?? "" })) : [{ amount: "", unit: "", name: "", note: "", group: "" }],
    steps: recipe.steps.length
      ? recipe.steps.map((step) => ({
          title: step.title ?? "",
          body: step.body,
          note: step.note ?? "",
          timerSeconds: step.timerSeconds,
          clips: clipsOf(step).map((clip) => ({
            url: clip.videoUrl,
            kind: clip.kind === "image" ? "image" : "video",
            focalX: clip.focalX ?? 50,
            focalY: clip.focalY ?? 50,
          })),
        }))
      : [{ title: "", body: "", note: "", timerSeconds: null, clips: [] }],
  };
}

export function emptyDraft(): RecipeEditorValue {
  return {
    title: "",
    description: "",
    prepMinutes: "15",
    cookMinutes: "20",
    servings: "4",
    difficulty: "easy",
    tags: "weeknight",
    slides: [],
    ingredients: [{ amount: "", unit: "", name: "", note: "", group: "" }],
    steps: [{ title: "", body: "", note: "", timerSeconds: null, clips: [] }],
    visibility: "public",
    imported: false,
    originalRecipe: false,
    sourceUrl: "",
    sourceCreatorName: "",
    sourcePlatform: "",
    aiParsed: false,
    quantitiesConfirmed: false,
  };
}

export function recipePayload(draft: RecipeEditorValue) {
  return {
    title: draft.title,
    description: draft.description,
    media: draft.slides.map(({ url, kind }) => ({ url, kind })),
    prepMinutes: Number(draft.prepMinutes) || 0,
    cookMinutes: Number(draft.cookMinutes) || 0,
    servings: Number(draft.servings) || 1,
    difficulty: draft.difficulty,
    tags: withQuickMealTag(splitTags(draft.tags), Number(draft.prepMinutes) || 0, Number(draft.cookMinutes) || 0).join(", "),
    ingredients: draft.ingredients.filter((item) => item.name.trim()),
    steps: draft.steps
      .filter((step) => step.body.trim() || step.title.trim())
      .map((step) => ({ title: step.title, body: step.body || step.title, note: step.note, timerSeconds: step.timerSeconds, clips: step.clips, videoUrl: step.clips[0]?.url ?? "" })),
    visibility: draft.visibility,
    imported: draft.imported,
    originalRecipe: draft.originalRecipe,
    sourceUrl: draft.sourceUrl,
    sourceCreatorName: draft.sourceCreatorName,
    sourcePlatform: draft.sourcePlatform,
    aiParsed: draft.aiParsed,
    quantitiesConfirmed: draft.quantitiesConfirmed,
  };
}

export function RecipeEditor({
  value,
  onChange,
  heading,
  submitLabel,
  onSubmit,
  showBack = false,
  helpers = heading === "New recipe",
  banner,
  initialImport = "",
}: {
  value: RecipeEditorValue;
  onChange: (value: RecipeEditorValue) => void;
  heading: string;
  submitLabel: string;
  onSubmit: () => Promise<void>;
  showBack?: boolean;
  helpers?: boolean;
  banner?: ReactNode;
  initialImport?: "link" | "photo" | "";
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const top = useScreenTop();
  const [query, setQuery] = useState("");
  const [catalog, setCatalog] = useState<{ name: string; amount: string; unit: string; note: string }[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<{ uri: string; kind: "image" | "video" } | null>(null);
  const [editing, setEditing] = useState<{ uri: string; kind: "image" | "video" } | null>(null);
  const [queue, setQueue] = useState<{ uri: string; kind: "image" | "video" }[]>([]);
  const [progress, setProgress] = useState(0);
  const [undo, setUndo] = useState<RecipeEditorValue | null>(null);
  const [organized, setOrganized] = useState("");
  const [section, setSection] = useState<"basics" | "ingredients" | "steps">("basics");
  const [frameDrag, setFrameDrag] = useState(false);
  const [speakOpen, setSpeakOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [socialOpen, setSocialOpen] = useState(initialImport === "link");
  const [photoOpen, setPhotoOpen] = useState(initialImport === "photo");
  const namedCount = value.ingredients.filter((item) => item.name.trim()).length;
  const stepCount = value.steps.filter((step) => step.body.trim()).length;
  const stepIndex = section === "basics" ? 0 : section === "ingredients" ? 1 : 2;
  const stepReady = [value.title.trim().length >= 3 || value.slides.length > 0, namedCount > 0, stepCount > 0];
  const saving = /save/i.test(submitLabel);

  function go(next: "basics" | "ingredients" | "steps") {
    void Haptics.selectionAsync();
    setSection(next);
  }

  function applyRecipe(
    recipe: { title: string; description: string; prep: number; cook: number; servings: number; difficulty?: "easy" | "medium" | "chef"; tags: string[]; ingredients: Ingredient[]; steps: { title?: string; body: string; note?: string; minutes: string }[] },
    meta?: { imported?: boolean; originalRecipe?: boolean; sourceUrl?: string; sourceCreatorName?: string; sourcePlatform?: string },
  ) {
    setUndo(value);
    onChange({
      ...value,
      title: recipe.title && recipe.title !== "Untitled recipe" ? recipe.title : value.title,
      description: recipe.description || value.description,
      prepMinutes: String(recipe.prep || value.prepMinutes),
      cookMinutes: String(recipe.cook || value.cookMinutes),
      servings: String(recipe.servings || value.servings),
      difficulty: recipe.difficulty === "medium" || recipe.difficulty === "chef" ? recipe.difficulty : value.difficulty,
      tags: visibleRecipeTags(recipe.tags).join(", ") || visibleRecipeTags(splitTags(value.tags)).join(", "),
      ingredients: recipe.ingredients.length ? recipe.ingredients.map((item) => ({ ...item, group: item.group ?? "" })) : value.ingredients,
      steps: recipe.steps.length
        ? recipe.steps.map((step) => ({
            title: step.title ?? "",
            body: step.body,
            note: step.note ?? "",
            timerSeconds: step.minutes ? Number(step.minutes) * 60 : null,
            clips: [],
          }))
        : value.steps,
      aiParsed: true,
      quantitiesConfirmed: false,
      imported: meta?.originalRecipe ? false : (meta?.imported ?? value.imported),
      originalRecipe: Boolean(meta?.originalRecipe),
      visibility: meta?.originalRecipe ? "public" : meta?.imported ? "private" : value.visibility,
      sourceUrl: meta?.sourceUrl ?? value.sourceUrl,
      sourceCreatorName: meta?.sourceCreatorName ?? value.sourceCreatorName,
      sourcePlatform: meta?.sourcePlatform ?? value.sourcePlatform,
    });
    setOrganized(`Organized: ${recipe.title || "recipe"}, ${recipe.ingredients.length} ingredients, ${recipe.steps.length} steps`);
  }

  function patch(next: Partial<RecipeEditorValue>) {
    onChange({ ...value, ...next });
  }

  async function pick() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError("Photo library access is needed to add pictures.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images", "videos"], allowsMultipleSelection: true, quality: 0.8 });
    if (result.canceled) return;
    const next = result.assets.slice(0, 8 - value.slides.length).map((asset) => ({
      uri: asset.uri,
      kind: asset.type === "video" ? ("video" as const) : ("image" as const),
    }));
    setQueue(next.slice(1));
    setReview(next[0] ?? null);
  }

  async function uploadEdited(edits: MobileEdits) {
    const current = editing ?? review;
    if (!current) return;
    setEditing(null);
    setReview(null);
    setBusy(true);
    setError("");
    try {
      const url = current.kind === "video" ? await uploadVideo(current.uri, setProgress, edits) : await uploadPhoto(current.uri, edits);
      patch({ slides: [...value.slides, { url, kind: current.kind, local: current.uri }] });
      const [head, ...rest] = queue;
      setQueue(rest);
      if (head) setReview(head);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload that file.");
    } finally {
      setBusy(false);
      setProgress(0);
    }
  }

  function moveSlide(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= value.slides.length) return;
    const slides = value.slides.slice();
    const [item] = slides.splice(index, 1);
    slides.splice(target, 0, item);
    patch({ slides });
  }

  function moveIngredient(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= value.ingredients.length) return;
    const ingredients = value.ingredients.slice();
    const [item] = ingredients.splice(index, 1);
    ingredients.splice(target, 0, item);
    patch({ ingredients });
  }

  function moveStep(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= value.steps.length) return;
    const steps = value.steps.slice();
    const [item] = steps.splice(index, 1);
    steps.splice(target, 0, item);
    patch({ steps });
  }

  async function search(next: string) {
    setQuery(next);
    const data = await api<{ items: { name: string; amount: string; unit: string; note: string }[] }>(`/api/mobile/catalog?q=${encodeURIComponent(next)}`);
    setCatalog(data.items);
  }

  async function submit() {
    if (value.aiParsed && !value.quantitiesConfirmed) {
      setError("Confirm the quantities before saving.");
      return;
    }
    if (value.title.trim().length < 3 || namedCount < 1 || stepCount < 1) {
      setError("Add a title, at least one ingredient, and one step.");
      return;
    }
    if (!value.slides.length && value.visibility !== "private" && !value.imported) {
      setError("Add a photo or a video.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onSubmit();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that recipe.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.page}>
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]} scrollEnabled={!frameDrag}>
      {showBack ? <BackButton label="Cancel" /> : null}
      <Text style={styles.title}>{heading}</Text>
      {banner}
      <Text style={styles.stepLabel}>Step {stepIndex + 1} of 3</Text>
      <View style={styles.nav}>
        {([
          ["basics", "Basics"],
          ["ingredients", "Ingredients"],
          ["steps", "Steps"],
        ] as const).map(([id, label], index) => {
          const done = stepReady[index] && stepIndex > index;
          const current = section === id;
          return (
            <View key={id} style={[styles.stepItem, index < 2 && styles.stepGrow]}>
              <Pressable onPress={() => go(id)} style={styles.stepHit}>
                <View style={[styles.stepBadge, (current || done) && styles.stepBadgeOn]}>
                  {done ? <Check size={13} color="#FFFFFF" /> : <Text style={[styles.stepBadgeText, (current || done) && styles.stepBadgeTextOn]}>{index + 1}</Text>}
                </View>
                <Text style={[styles.navText, current && styles.navTextOn]}>{label}</Text>
              </Pressable>
              {index < 2 ? <View style={styles.rail}><View style={[styles.railFill, { width: stepIndex > index ? "100%" : "0%" }]} /></View> : null}
            </View>
          );
        })}
      </View>
      {section === "basics" ? (
        <View style={styles.stack}>
      {helpers ? (
        <View>
          <SectionHead icon={<Mic size={14} color={colors.muted} />} label="Quick Import" />
          <View style={styles.panel}>
            <View style={[styles.row, { flexWrap: "wrap" }]}>
              <Pressable onPress={() => { hapticLight(); setSpeakOpen((value) => !value); setNotesOpen(false); setSocialOpen(false); setPhotoOpen(false); }} style={({ pressed }) => [styles.importPill, pressed && styles.pressed]}>
                <Mic size={15} color={colors.ink} />
                <Text style={styles.importText} numberOfLines={1}>Speak a Recipe</Text>
              </Pressable>
              <Pressable onPress={() => { hapticLight(); setNotesOpen((value) => !value); setSpeakOpen(false); setSocialOpen(false); setPhotoOpen(false); }} style={({ pressed }) => [styles.importPill, pressed && styles.pressed]}>
                <ClipboardPaste size={15} color={colors.ink} />
                <Text style={styles.importText} numberOfLines={1}>Paste Notes</Text>
              </Pressable>
              <Pressable onPress={() => { hapticLight(); setSocialOpen((value) => !value); setSpeakOpen(false); setNotesOpen(false); setPhotoOpen(false); }} style={({ pressed }) => [styles.importPill, pressed && styles.pressed]}>
                <Link size={15} color={colors.ink} />
                <Text style={styles.importText} numberOfLines={1}>Paste a link</Text>
              </Pressable>
              <Pressable onPress={() => { hapticLight(); setPhotoOpen((value) => !value); setSpeakOpen(false); setNotesOpen(false); setSocialOpen(false); }} style={({ pressed }) => [styles.importPill, pressed && styles.pressed]}>
                <Text style={styles.importText} numberOfLines={1}>Snap a photo</Text>
              </Pressable>
            </View>
            {speakOpen ? <DictateCard onOrganize={(recipe) => applyRecipe(recipe)} /> : null}
            {notesOpen ? <NotesCard onOrganize={(recipe) => applyRecipe(recipe)} /> : null}
            {socialOpen ? (
              <SocialCard
                onOrganize={(recipe, _source, meta) => applyRecipe(recipe, { imported: !meta?.originalRecipe, ...meta })}
                onUseNotes={() => {
                  setSocialOpen(false);
                  setNotesOpen(true);
                }}
              />
            ) : null}
            {photoOpen ? <PhotoCard onOrganize={(recipe) => applyRecipe(recipe)} /> : null}
            {organized ? (
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <Text style={{ flex: 1, color: colors.ink }}>{organized}</Text>
                {undo ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      onChange(undo);
                      setUndo(null);
                      setOrganized("");
                    }}
                  >
                    <Text style={{ color: colors.accent, fontWeight: "700" }}>Undo</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
        </View>
      ) : null}
      <View>
        <SectionHead icon={<ImageIcon size={14} color={colors.muted} />} label="Photos & Video" hint={value.slides.length ? `${value.slides.length} added` : "Cover first"} />
        <View style={styles.panel}>
          <Pressable onPress={() => void pick()} style={styles.mediaAdd}>
            <Text style={styles.mediaAddText}>{busy ? `Uploading ${progress || ""}`.trim() : "Add photos or video"}</Text>
          </Pressable>
          <View style={styles.grid}>
            {value.slides.map((slide, index) => (
              <View key={`${slide.url}-${index}`} style={styles.tile}>
                <RecipeThumb uri={slide.local || slide.url} video={slide.kind === "video"} style={styles.thumb} />
                <Text style={styles.badge}>{index === 0 ? "Cover" : String(index + 1)}</Text>
                <View style={styles.moves}>
                  <Pressable onPress={() => moveSlide(index, -1)}><Text style={styles.move}>Earlier</Text></Pressable>
                  <Pressable onPress={() => moveSlide(index, 1)}><Text style={styles.move}>Later</Text></Pressable>
                  <Pressable onPress={() => patch({ slides: value.slides.filter((_, item) => item !== index) })}><Text style={styles.move}>Remove</Text></Pressable>
                </View>
              </View>
            ))}
          </View>
        </View>
      </View>
      <View>
        <SectionHead icon={<List size={14} color={colors.muted} />} label="Recipe Details" />
        <View style={styles.panel}>
          <TextInput style={styles.titleInput} placeholder="Name the dish" placeholderTextColor={colors.muted} value={value.title} onChangeText={(title) => patch({ title })} />
          <View style={styles.hairline} />
          <TextInput style={styles.storyInput} multiline placeholder="The story, if you want one" placeholderTextColor={colors.muted} value={value.description} onChangeText={(description) => patch({ description })} />
        </View>
      </View>
      <View>
        <SectionHead icon={<Timer size={14} color={colors.muted} />} label="Cooking Details" />
        <View style={styles.panel}>
          <TimeDialField label="Prep Time" minutes={Number(value.prepMinutes) || 0} onChange={(prepMinutes) => patch({ prepMinutes: String(prepMinutes) })} />
          <TimeDialField label="Cook Time" minutes={Number(value.cookMinutes) || 0} onChange={(cookMinutes) => patch({ cookMinutes: String(cookMinutes) })} />
          <View style={[styles.summary, { backgroundColor: colors.chip }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: colors.ink }]}>Total Time</Text>
              <Text style={[styles.fieldHint, { color: colors.muted }]}>Prep plus cook</Text>
            </View>
            <Text style={[styles.summaryValue, { color: (Number(value.prepMinutes) || 0) + (Number(value.cookMinutes) || 0) > 0 ? colors.ink : colors.muted, fontFamily: fonts.display }]}>
              {formatCookTime((Number(value.prepMinutes) || 0) + (Number(value.cookMinutes) || 0))}
            </Text>
          </View>
          <View style={[styles.servingsCard, { backgroundColor: colors.chip }]}>
            <Text style={[styles.fieldLabel, { color: colors.ink }]}>Servings</Text>
            <Text style={[styles.fieldHint, { color: colors.muted }]}>How many people this feeds</Text>
            <View style={[styles.stepper, { marginTop: 10 }]}>
              <Pressable
                accessibilityLabel="Fewer servings"
                onPress={() => {
                  void Haptics.selectionAsync();
                  patch({ servings: String(Math.max(1, (Number(value.servings) || 1) - 1)) });
                }}
                style={[styles.stepBtn, { backgroundColor: colors.card }]}
              >
                <Text style={[styles.stepBtnText, { color: colors.ink }]}>−</Text>
              </Pressable>
              <Text style={[styles.summaryValue, { color: colors.ink, fontFamily: fonts.display, minWidth: 120, textAlign: "center" }]}>{formatServings(Number(value.servings) || 1)}</Text>
              <Pressable
                accessibilityLabel="More servings"
                onPress={() => {
                  void Haptics.selectionAsync();
                  patch({ servings: String(Math.min(50, (Number(value.servings) || 1) + 1)) });
                }}
                style={[styles.stepBtn, { backgroundColor: colors.card }]}
              >
                <Text style={[styles.stepBtnText, { color: colors.ink }]}>+</Text>
              </Pressable>
            </View>
          </View>
          <View>
            <Text style={[styles.fieldLabel, { color: colors.ink, marginBottom: 8 }]}>Difficulty</Text>
            <View style={styles.row}>
              {([
                ["easy", "Easy"],
                ["medium", "Medium"],
                ["chef", "Chef Level"],
              ] as const).map(([difficulty, label]) => (
                <Pressable key={difficulty} onPress={() => patch({ difficulty })} style={[styles.chip, styles.flex, value.difficulty === difficulty && styles.chipOn]}>
                  <Text style={[styles.chipText, { textAlign: "center" }, value.difficulty === difficulty && styles.chipTextOn]}>{label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          <View>
            <Text style={[styles.fieldLabel, { color: colors.ink, marginBottom: 8 }]}>Tags (optional)</Text>
            <TextInput style={styles.input} placeholder="weeknight, pasta, dinner" placeholderTextColor={colors.muted} value={value.tags} onChangeText={(tags) => patch({ tags })} />
          </View>
        </View>
      </View>
        </View>
      ) : null}
      {section === "ingredients" ? (
        <View style={styles.stack}>
          <SectionHead icon={<List size={14} color={colors.muted} />} label="Ingredients" hint={`${namedCount} · Amounts are optional`} />
          <View style={styles.panel}>
            <TextInput style={styles.input} placeholder="Search the catalog" placeholderTextColor={colors.muted} value={query} onChangeText={(next) => void search(next)} />
            {catalog.slice(0, 6).map((item) => (
              <Pressable key={item.name} onPress={() => patch({ ingredients: [...value.ingredients.filter((row) => row.name), { amount: item.amount, unit: item.unit, name: item.name, note: item.note, group: value.ingredients.at(-1)?.group ?? "" }] })}>
                <Text style={styles.catalog}>{item.name}</Text>
              </Pressable>
            ))}
          </View>
          {value.ingredients.map((item, index) => (
            <View key={index} style={styles.rowCard}>
              {item.group && item.group !== value.ingredients[index - 1]?.group ? <Text style={styles.sectionHint}>{item.group}</Text> : null}
              <View style={styles.row}>
                <TextInput style={[styles.input, styles.small]} placeholder="Amt" placeholderTextColor={colors.muted} value={item.amount} onChangeText={(amount) => patch({ ingredients: value.ingredients.map((row, rowIndex) => (rowIndex === index ? { ...row, amount } : row)) })} />
                <TextInput style={[styles.input, styles.small]} placeholder="Unit" placeholderTextColor={colors.muted} value={item.unit} onChangeText={(unit) => patch({ ingredients: value.ingredients.map((row, rowIndex) => (rowIndex === index ? { ...row, unit } : row)) })} />
                <TextInput style={[styles.input, styles.flex]} placeholder="Ingredient" placeholderTextColor={colors.muted} value={item.name} onChangeText={(name) => patch({ ingredients: value.ingredients.map((row, rowIndex) => (rowIndex === index ? { ...row, name } : row)) })} />
              </View>
              <TextInput style={styles.input} placeholder="Group, optional" placeholderTextColor={colors.muted} value={item.group ?? ""} onChangeText={(group) => patch({ ingredients: value.ingredients.map((row, rowIndex) => (rowIndex === index ? { ...row, group } : row)) })} />
              <TextInput style={styles.input} placeholder="Note, optional" placeholderTextColor={colors.muted} value={item.note} onChangeText={(note) => patch({ ingredients: value.ingredients.map((row, rowIndex) => (rowIndex === index ? { ...row, note } : row)) })} />
              <View style={styles.row}>
                <Pressable onPress={() => moveIngredient(index, -1)}><Text style={styles.move}>Up</Text></Pressable>
                <Pressable onPress={() => moveIngredient(index, 1)}><Text style={styles.move}>Down</Text></Pressable>
                <Pressable onPress={() => patch({ ingredients: value.ingredients.length === 1 ? value.ingredients : value.ingredients.filter((_, rowIndex) => rowIndex !== index) })}><Text style={styles.move}>Remove</Text></Pressable>
              </View>
            </View>
          ))}
          <Button label="Add ingredient" tone="ghost" onPress={() => patch({ ingredients: [...value.ingredients, { amount: "", unit: "", name: "", note: "", group: value.ingredients.at(-1)?.group ?? "" }] })} />
        </View>
      ) : null}
      {section === "steps" ? (
        <View style={styles.stack}>
          <SectionHead icon={<ListOrdered size={14} color={colors.muted} />} label="Instructions" hint={`${stepCount} added`} />
          {value.steps.map((step, index) => (
            <View key={index} style={styles.stepCard}>
              <View style={styles.stepHead}>
                <View style={styles.stepNum}><Text style={styles.stepNumText}>{index + 1}</Text></View>
                <Text style={styles.stepTitle}>Step {index + 1}</Text>
              </View>
              <TextInput
                style={styles.input}
                placeholder="Step title, optional"
                placeholderTextColor={colors.muted}
                value={step.title}
                onChangeText={(title) => patch({ steps: value.steps.map((row, rowIndex) => (rowIndex === index ? { ...row, title } : row)) })}
              />
              <TextInput
                style={[styles.input, styles.area]}
                multiline
                placeholder={`Step ${index + 1}`}
                placeholderTextColor={colors.muted}
                value={step.body}
                onChangeText={(body) => patch({ steps: value.steps.map((row, rowIndex) => (rowIndex === index ? { ...row, body } : row)) })}
              />
              <TextInput
                style={styles.input}
                placeholder="Note, such as The Science"
                placeholderTextColor={colors.muted}
                value={step.note}
                onChangeText={(note) => patch({ steps: value.steps.map((row, rowIndex) => (rowIndex === index ? { ...row, note } : row)) })}
              />
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                placeholder="Timer seconds, optional"
                placeholderTextColor={colors.muted}
                value={step.timerSeconds == null ? "" : String(step.timerSeconds)}
                onChangeText={(timer) => patch({ steps: value.steps.map((row, rowIndex) => (rowIndex === index ? { ...row, timerSeconds: timer.trim() ? Number(timer.replace(/[^\d]/g, "")) || 0 : null } : row)) })}
              />
              <View style={styles.stepFoot}>
                <StepClipField clips={step.clips} onChange={(clips) => patch({ steps: value.steps.map((row, rowIndex) => (rowIndex === index ? { ...row, clips } : row)) })} onDragActive={setFrameDrag} />
                <View style={styles.actions}>
                  <Pressable accessibilityRole="button" accessibilityLabel="Move step up" onPress={() => moveStep(index, -1)} style={[styles.actionBtn, { backgroundColor: colors.chip, borderColor: colors.line }]}>
                    <ArrowUp size={16} color={colors.ink} />
                    <Text style={[styles.actionText, { color: colors.ink }]}>Up</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="Move step down" onPress={() => moveStep(index, 1)} style={[styles.actionBtn, { backgroundColor: colors.chip, borderColor: colors.line }]}>
                    <ArrowDown size={16} color={colors.ink} />
                    <Text style={[styles.actionText, { color: colors.ink }]}>Down</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => patch({ steps: value.steps.length === 1 ? value.steps : value.steps.filter((_, rowIndex) => rowIndex !== index) })}
                    style={[styles.actionBtn, styles.actionDanger]}
                  >
                    <Trash2 size={16} color="#9F1D16" />
                    <Text style={styles.actionDangerText}>Delete step</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ))}
          <Button label="Add step" tone="ghost" onPress={() => patch({ steps: [...value.steps, { title: "", body: "", note: "", timerSeconds: null, clips: [] }] })} />
        </View>
      ) : null}
      <View style={styles.panel}>
        <Text style={[styles.fieldLabel, { color: colors.ink }]}>{value.visibility === "private" ? "Private in your Cookbook" : "Public recipe"}</Text>
        <Text style={{ color: colors.muted, marginTop: 4 }}>
          {value.originalRecipe
            ? "Your original Reel or TikTok can publish as a public recipe after you confirm the quantities."
            : value.imported
              ? "Imports default to private in your Cookbook. Only you can open this recipe until you share it."
              : "Private recipes stay in your Cookbook and stay out of Home, Search, and profiles."}
        </Text>
        <Button label={value.visibility === "private" ? "Make public" : "Keep private"} tone="ghost" onPress={() => patch({ visibility: value.visibility === "private" ? "public" : "private" })} />
      </View>
      {value.aiParsed ? (
        <View style={styles.panel}>
          <Text style={[styles.fieldLabel, { color: colors.ink }]}>Confirm quantities</Text>
          <Text style={{ color: colors.muted, marginTop: 4 }}>Parsed recipes can mix up 1 tbsp and 1 tsp. Check every amount, unit, and food-safety step before saving.</Text>
          {value.ingredients.filter((item) => item.name.trim()).map((item, index) => (
            <Text key={`${item.name}-${index}`} style={{ color: colors.ink, marginTop: 6 }}>
              {[item.amount, item.unit].filter(Boolean).join(" ") || "No amount"} {item.name}
            </Text>
          ))}
          <Pressable onPress={() => patch({ quantitiesConfirmed: !value.quantitiesConfirmed })} style={{ marginTop: 10 }}>
            <Text style={{ color: colors.ink, fontWeight: "700" }}>{value.quantitiesConfirmed ? "Checked the quantities" : "I've checked the quantities"}</Text>
          </Pressable>
        </View>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {review && !editing ? <MediaReview uri={review.uri} kind={review.kind} onCancel={() => { setReview(null); setQueue([]); }} onEdit={() => setEditing(review)} onUse={() => void uploadEdited(emptyMobileEdits())} /> : null}
      {editing ? <MediaEditor uri={editing.uri} kind={editing.kind} onCancel={() => setEditing(null)} onDone={(edits) => void uploadEdited(edits)} /> : null}
    </ScrollView>
    <View style={styles.footer}>
      {section === "basics" ? (
        saving ? (
          <Pressable onPress={() => void submit()} style={styles.back}>
            <Text style={styles.backText}>{busy ? "Saving…" : submitLabel}</Text>
          </Pressable>
        ) : (
          <View style={{ flex: 1 }} />
        )
      ) : (
        <Pressable onPress={() => go(section === "steps" ? "ingredients" : "basics")} style={styles.back}>
          <Text style={styles.backText}>Back</Text>
        </Pressable>
      )}
      {section === "basics" ? (
        <Pressable onPress={() => go("ingredients")} style={styles.publish}>
          <Text style={styles.publishText}>Next: Ingredients</Text>
          <ChevronRight size={16} color="#FFFFFF" />
        </Pressable>
      ) : null}
      {section === "ingredients" ? (
        <Pressable onPress={() => go("steps")} style={styles.publish}>
          <Text style={styles.publishText}>Next: Steps</Text>
          <ChevronRight size={16} color="#FFFFFF" />
        </Pressable>
      ) : null}
      {section === "steps" ? (
        <Pressable onPress={() => void submit()} style={styles.publish}>
          <Text style={styles.publishText}>{busy ? "Saving…" : submitLabel}</Text>
        </Pressable>
      ) : null}
    </View>
    </View>
  );
}

function SectionHead({ icon, label, hint }: { icon: ReactNode; label: string; hint?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8, paddingHorizontal: 2 }}>
      {icon}
      <Text style={{ color: colors.muted, fontSize: 11, fontWeight: "700", letterSpacing: 1.3, textTransform: "uppercase" }}>{label}</Text>
      {hint ? <Text style={{ marginLeft: "auto", color: colors.muted, fontSize: 11, fontWeight: "700" }}>{hint}</Text> : null}
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, gap: 16, paddingBottom: 108 },
  stack: { gap: 16 },
  panel: { backgroundColor: colors.card, borderRadius: 20, padding: 12, gap: 10 },
  rowCard: { backgroundColor: colors.card, borderRadius: 18, padding: 12, gap: 8 },
  stepCard: { backgroundColor: colors.card, borderRadius: 18, padding: 12, gap: 10 },
  stepHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepNum: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.accent },
  stepNumText: { color: "#FFFFFF", fontWeight: "700", fontSize: 12 },
  stepTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.ink },
  sectionHint: { fontSize: 11, fontWeight: "700", letterSpacing: 1.4, textTransform: "uppercase", color: colors.muted, marginBottom: 6 },
  stepFoot: { gap: 8, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  hairline: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
  title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink },
  input: { backgroundColor: colors.chip, borderRadius: 14, padding: 12, color: colors.ink },
  area: { minHeight: 80, textAlignVertical: "top" },
  grid: { gap: 8 },
  tile: { backgroundColor: colors.card, borderRadius: 18, overflow: "hidden" },
  thumb: { width: "100%", height: 160 },
  badge: { position: "absolute", left: 8, top: 8, backgroundColor: "rgba(20,20,19,0.72)", color: "#FFFFFF", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, fontSize: 11, fontWeight: "700", overflow: "hidden" },
  moves: { flexDirection: "row", gap: 12, padding: 8 },
  move: { fontWeight: "600", color: colors.ink },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  actionBtn: { minHeight: 40, borderRadius: 999, borderWidth: 1, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 6 },
  actionText: { fontWeight: "700", fontSize: 13 },
  actionDanger: { backgroundColor: "rgba(180,35,24,0.10)", borderColor: "rgba(180,35,24,0.28)" },
  actionDangerText: { fontWeight: "700", fontSize: 13, color: "#9F1D16" },
  section: { fontFamily: fonts.display, fontSize: 26, color: colors.ink, marginTop: 8 },
  catalog: { paddingVertical: 6, color: colors.ink },
  error: { color: colors.accent },
  row: { flexDirection: "row", gap: 8, alignItems: "center" },
  flex: { flex: 1 },
  small: { width: 72 },
  block: { gap: 8 },
  summary: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 12 },
  servingsCard: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12 },
  summaryValue: { fontSize: 24 },
  fieldLabel: { fontSize: 15, fontWeight: "700" },
  fieldHint: { marginTop: 2, fontSize: 12 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  stepBtnText: { fontSize: 20, fontWeight: "700" },
  chip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.chip },
  chipOn: { backgroundColor: colors.ink },
  chipText: { color: colors.ink, fontWeight: "600", textTransform: "capitalize" },
  chipTextOn: { color: colors.paper },
  stepLabel: { color: colors.muted, fontSize: 11, fontWeight: "700", letterSpacing: 1.4, textTransform: "uppercase" },
  nav: { flexDirection: "row", alignItems: "center" },
  stepItem: { flexDirection: "row", alignItems: "center" },
  stepGrow: { flex: 1 },
  stepHit: { flexDirection: "row", alignItems: "center", gap: 6 },
  stepBadge: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: colors.chip },
  stepBadgeOn: { backgroundColor: colors.accent },
  stepBadgeText: { color: colors.muted, fontWeight: "700", fontSize: 12 },
  stepBadgeTextOn: { color: "#FFFFFF" },
  rail: { flex: 1, height: 3, marginHorizontal: 8, borderRadius: 99, backgroundColor: colors.line, overflow: "hidden" },
  railFill: { height: 3, backgroundColor: colors.accent },
  navText: { color: colors.muted, fontWeight: "700", fontSize: 12 },
  navTextOn: { color: colors.ink },
  importPill: { flexGrow: 1, flexBasis: "46%", minHeight: 46, borderRadius: 999, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center", paddingVertical: 12, paddingHorizontal: 16, flexDirection: "row", gap: 8 },
  importText: { color: colors.ink, fontWeight: "700", fontSize: 14, lineHeight: 18 },
  pressed: { transform: [{ scale: 0.97 }] },
  mediaAdd: { borderRadius: 18, backgroundColor: colors.chip, alignItems: "center", paddingVertical: 16 },
  mediaAddText: { color: colors.ink, fontWeight: "700" },
  titleInput: { fontFamily: fonts.display, fontSize: 32, color: colors.ink, paddingVertical: 4 },
  storyInput: { fontFamily: fonts.displayItalic, fontSize: 18, color: colors.ink, minHeight: 56, textAlignVertical: "top" },
  next: { borderRadius: 999, backgroundColor: colors.chip, alignItems: "center", paddingVertical: 12 },
  nextText: { color: colors.ink, fontWeight: "700" },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 18, backgroundColor: colors.paper, flexDirection: "row", alignItems: "center", gap: 8 },
  back: { borderRadius: 999, backgroundColor: colors.chip, paddingHorizontal: 16, paddingVertical: 12 },
  backText: { color: colors.ink, fontWeight: "700" },
  publish: { marginLeft: "auto", borderRadius: 999, backgroundColor: colors.accent, alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, flexDirection: "row", gap: 4 },
  publishText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
  });
}
