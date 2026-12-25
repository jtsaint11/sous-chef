import * as ImagePicker from "expo-image-picker";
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
import { DictateCard } from "./dictate";
import { NotesCard } from "./notes-card";

type Ingredient = { amount: string; unit: string; name: string; note: string };
type StepDraft = { body: string; timerSeconds: number | null; clips: { url: string; kind: "image" | "video" }[] };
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
};

export function draftFromRecipe(recipe: Recipe): RecipeEditorValue {
  return {
    title: recipe.title,
    description: recipe.description,
    prepMinutes: String(recipe.prep ?? 0),
    cookMinutes: String(recipe.cook ?? 0),
    servings: String(recipe.servings ?? 4),
    difficulty: recipe.difficulty === "medium" || recipe.difficulty === "chef" ? recipe.difficulty : "easy",
    tags: recipe.tags.join(", "),
    slides: recipe.media.map((slide) => ({ url: slide.url, kind: slide.kind })),
    ingredients: recipe.ingredients.length ? recipe.ingredients : [{ amount: "", unit: "", name: "", note: "" }],
    steps: recipe.steps.length
      ? recipe.steps.map((step) => ({
          body: step.body,
          timerSeconds: step.timerSeconds,
          clips: clipsOf(step).map((clip) => ({ url: clip.videoUrl, kind: clip.kind === "image" ? "image" : "video" })),
        }))
      : [{ body: "", timerSeconds: null, clips: [] }],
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
    ingredients: [{ amount: "", unit: "", name: "", note: "" }],
    steps: [{ body: "", timerSeconds: null, clips: [] }],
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
    tags: draft.tags,
    ingredients: draft.ingredients.filter((item) => item.name.trim()),
    steps: draft.steps
      .filter((step) => step.body.trim())
      .map((step) => ({ body: step.body, timerSeconds: step.timerSeconds, clips: step.clips, videoUrl: step.clips[0]?.url ?? "" })),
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
}: {
  value: RecipeEditorValue;
  onChange: (value: RecipeEditorValue) => void;
  heading: string;
  submitLabel: string;
  onSubmit: () => Promise<void>;
  showBack?: boolean;
  helpers?: boolean;
  banner?: ReactNode;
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

  function applyRecipe(recipe: { title: string; description: string; prep: number; cook: number; servings: number; difficulty?: "easy" | "medium" | "chef"; tags: string[]; ingredients: Ingredient[]; steps: { body: string; minutes: string }[] }) {
    setUndo(value);
    onChange({
      ...value,
      title: recipe.title && recipe.title !== "Untitled recipe" ? recipe.title : value.title,
      description: recipe.description || value.description,
      prepMinutes: String(recipe.prep || value.prepMinutes),
      cookMinutes: String(recipe.cook || value.cookMinutes),
      servings: String(recipe.servings || value.servings),
      difficulty: recipe.difficulty === "medium" || recipe.difficulty === "chef" ? recipe.difficulty : value.difficulty,
      tags: recipe.tags.length ? recipe.tags.join(", ") : value.tags,
      ingredients: recipe.ingredients.length ? recipe.ingredients : value.ingredients,
      steps: recipe.steps.length
        ? recipe.steps.map((step) => ({
            body: step.body,
            timerSeconds: step.minutes ? Number(step.minutes) * 60 : null,
            clips: [],
          }))
        : value.steps,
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
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      {showBack ? <BackButton label="Cancel" /> : null}
      <Text style={styles.title}>{heading}</Text>
      {banner}
      {helpers ? (
        <>
          <DictateCard onOrganize={(recipe) => applyRecipe(recipe)} />
          <NotesCard onOrganize={(recipe) => applyRecipe(recipe)} />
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
        </>
      ) : null}
      <TextInput style={styles.input} placeholder="Title" placeholderTextColor={colors.muted} value={value.title} onChangeText={(title) => patch({ title })} />
      <TextInput style={[styles.input, styles.area]} multiline placeholder="Story" placeholderTextColor={colors.muted} value={value.description} onChangeText={(description) => patch({ description })} />
      <View style={styles.row}>
        <TextInput style={[styles.input, styles.flex]} keyboardType="number-pad" placeholder="Prep min" placeholderTextColor={colors.muted} value={value.prepMinutes} onChangeText={(prepMinutes) => patch({ prepMinutes })} />
        <TextInput style={[styles.input, styles.flex]} keyboardType="number-pad" placeholder="Cook min" placeholderTextColor={colors.muted} value={value.cookMinutes} onChangeText={(cookMinutes) => patch({ cookMinutes })} />
        <TextInput style={[styles.input, styles.flex]} keyboardType="number-pad" placeholder="Servings" placeholderTextColor={colors.muted} value={value.servings} onChangeText={(servings) => patch({ servings })} />
      </View>
      <View style={styles.row}>
        {(["easy", "medium", "chef"] as const).map((difficulty) => (
          <Pressable key={difficulty} onPress={() => patch({ difficulty })} style={[styles.chip, value.difficulty === difficulty && styles.chipOn]}>
            <Text style={[styles.chipText, value.difficulty === difficulty && styles.chipTextOn]}>{difficulty}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput style={styles.input} placeholder="Tags, cuisine, categories" placeholderTextColor={colors.muted} value={value.tags} onChangeText={(tags) => patch({ tags })} />
      <Button label={busy ? `Uploading ${progress || ""}`.trim() : "Add photos or video"} onPress={() => void pick()} tone="ghost" />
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
      <Text style={styles.section}>Ingredients</Text>
      <TextInput style={styles.input} placeholder="Search the catalog" placeholderTextColor={colors.muted} value={query} onChangeText={(next) => void search(next)} />
      {catalog.slice(0, 6).map((item) => (
        <Pressable key={item.name} onPress={() => patch({ ingredients: [...value.ingredients.filter((row) => row.name), { amount: item.amount, unit: item.unit, name: item.name, note: item.note }] })}>
          <Text style={styles.catalog}>{item.name}</Text>
        </Pressable>
      ))}
      {value.ingredients.map((item, index) => (
        <View key={index} style={styles.block}>
          <View style={styles.row}>
            <TextInput style={[styles.input, styles.small]} placeholder="Amt" placeholderTextColor={colors.muted} value={item.amount} onChangeText={(amount) => patch({ ingredients: value.ingredients.map((row, rowIndex) => (rowIndex === index ? { ...row, amount } : row)) })} />
            <TextInput style={[styles.input, styles.small]} placeholder="Unit" placeholderTextColor={colors.muted} value={item.unit} onChangeText={(unit) => patch({ ingredients: value.ingredients.map((row, rowIndex) => (rowIndex === index ? { ...row, unit } : row)) })} />
            <TextInput style={[styles.input, styles.flex]} placeholder="Ingredient" placeholderTextColor={colors.muted} value={item.name} onChangeText={(name) => patch({ ingredients: value.ingredients.map((row, rowIndex) => (rowIndex === index ? { ...row, name } : row)) })} />
          </View>
          <TextInput style={styles.input} placeholder="Note, optional" placeholderTextColor={colors.muted} value={item.note} onChangeText={(note) => patch({ ingredients: value.ingredients.map((row, rowIndex) => (rowIndex === index ? { ...row, note } : row)) })} />
          <View style={styles.row}>
            <Pressable onPress={() => moveIngredient(index, -1)}><Text style={styles.move}>Up</Text></Pressable>
            <Pressable onPress={() => moveIngredient(index, 1)}><Text style={styles.move}>Down</Text></Pressable>
            <Pressable onPress={() => patch({ ingredients: value.ingredients.length === 1 ? value.ingredients : value.ingredients.filter((_, rowIndex) => rowIndex !== index) })}><Text style={styles.move}>Remove</Text></Pressable>
          </View>
        </View>
      ))}
      <Button label="Add ingredient" tone="ghost" onPress={() => patch({ ingredients: [...value.ingredients, { amount: "", unit: "", name: "", note: "" }] })} />
      <Text style={styles.section}>Steps</Text>
      {value.steps.map((step, index) => (
        <View key={index} style={styles.block}>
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
            keyboardType="number-pad"
            placeholder="Timer seconds, optional"
            placeholderTextColor={colors.muted}
            value={step.timerSeconds == null ? "" : String(step.timerSeconds)}
            onChangeText={(timer) => patch({ steps: value.steps.map((row, rowIndex) => (rowIndex === index ? { ...row, timerSeconds: timer.trim() ? Number(timer.replace(/[^\d]/g, "")) || 0 : null } : row)) })}
          />
          <StepClipField clips={step.clips} onChange={(clips) => patch({ steps: value.steps.map((row, rowIndex) => (rowIndex === index ? { ...row, clips } : row)) })} />
          <View style={styles.row}>
            <Pressable onPress={() => moveStep(index, -1)}><Text style={styles.move}>Up</Text></Pressable>
            <Pressable onPress={() => moveStep(index, 1)}><Text style={styles.move}>Down</Text></Pressable>
            <Pressable onPress={() => patch({ steps: value.steps.length === 1 ? value.steps : value.steps.filter((_, rowIndex) => rowIndex !== index) })}><Text style={styles.move}>Delete step</Text></Pressable>
          </View>
        </View>
      ))}
      <Button label="Add step" tone="ghost" onPress={() => patch({ steps: [...value.steps, { body: "", timerSeconds: null, clips: [] }] })} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label={busy ? "Saving…" : submitLabel} onPress={() => void submit()} />
      {review && !editing ? <MediaReview uri={review.uri} kind={review.kind} onCancel={() => { setReview(null); setQueue([]); }} onEdit={() => setEditing(review)} onUse={() => void uploadEdited(emptyMobileEdits())} /> : null}
      {editing ? <MediaEditor uri={editing.uri} kind={editing.kind} onCancel={() => setEditing(null)} onDone={(edits) => void uploadEdited(edits)} /> : null}
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, gap: 10, paddingBottom: 48 },
  title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink },
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, padding: 12, color: colors.ink },
  area: { minHeight: 80, textAlignVertical: "top" },
  grid: { gap: 8 },
  tile: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  thumb: { width: "100%", height: 160 },
  badge: { position: "absolute", left: 8, top: 8, backgroundColor: colors.white, paddingHorizontal: 6, paddingVertical: 2, fontSize: 11, fontWeight: "700" },
  moves: { flexDirection: "row", gap: 12, padding: 8 },
  move: { fontWeight: "600", color: colors.ink },
  section: { fontFamily: fonts.display, fontSize: 26, color: colors.ink, marginTop: 8 },
  catalog: { paddingVertical: 6, color: colors.ink },
  error: { color: colors.accent },
  row: { flexDirection: "row", gap: 8, alignItems: "center" },
  flex: { flex: 1 },
  small: { width: 72 },
  block: { gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.white },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { color: colors.ink, fontWeight: "600", textTransform: "capitalize" },
  chipTextOn: { color: colors.white },
  });
}
