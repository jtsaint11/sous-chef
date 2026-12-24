import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { api, uploadPhoto, uploadVideo } from "../../src/api";
import { colors, fonts } from "../../src/theme";
import type { DraftSlide } from "../../src/types";
import { StepClipField } from "../../src/step-clip";
import { Button } from "../../src/ui";

type Ingredient = { amount: string; unit: string; name: string; note: string };
type StepDraft = { body: string; videoUrl: string };

export default function CreateScreen() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [slides, setSlides] = useState<DraftSlide[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([{ amount: "", unit: "", name: "", note: "" }]);
  const [steps, setSteps] = useState<StepDraft[]>([{ body: "", videoUrl: "" }]);
  const [query, setQuery] = useState("");
  const [catalog, setCatalog] = useState<{ name: string; amount: string; unit: string; note: string }[]>([]);
  const [spoken, setSpoken] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function pick() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError("Photo library access is needed to add pictures.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images", "videos"], allowsMultipleSelection: true, quality: 0.8 });
    if (result.canceled) return;
    setBusy(true);
    setError("");
    try {
      const next = [...slides];
      for (const asset of result.assets.slice(0, 8 - next.length)) {
        if (asset.type === "video") {
          const url = await uploadVideo(asset.uri);
          next.push({ url, kind: "video", local: asset.uri });
        } else {
          const url = await uploadPhoto(asset.uri);
          next.push({ url, kind: "image", local: asset.uri });
        }
      }
      setSlides(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload that file.");
    } finally {
      setBusy(false);
    }
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= slides.length) return;
    const next = slides.slice();
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setSlides(next);
  }

  async function search(value: string) {
    setQuery(value);
    const data = await api<{ items: { name: string; amount: string; unit: string; note: string }[] }>(`/api/mobile/catalog?q=${encodeURIComponent(value)}`);
    setCatalog(data.items);
  }

  async function organize() {
    const data = await api<{ recipe: { title?: string; description?: string; ingredients?: Ingredient[]; steps?: { body: string }[] } }>("/api/recipes/parse-voice", {
      method: "POST",
      body: JSON.stringify({ transcript: spoken }),
    });
    if (data.recipe.title) setTitle(data.recipe.title);
    if (data.recipe.description) setDescription(data.recipe.description);
    if (data.recipe.ingredients?.length) setIngredients(data.recipe.ingredients);
    if (data.recipe.steps?.length) setSteps(data.recipe.steps.map((step) => ({ body: step.body, videoUrl: "" })));
  }

  async function publish() {
    setBusy(true);
    setError("");
    try {
      const result = await api<{ slug: string }>("/api/mobile/recipes", {
        method: "POST",
        body: JSON.stringify({
          title,
          description,
          media: slides.map(({ url, kind }) => ({ url, kind })),
          prepMinutes: 15,
          cookMinutes: 20,
          servings: 4,
          difficulty: "easy",
          tags: "weeknight",
          ingredients: ingredients.filter((item) => item.name.trim()),
          steps: steps.filter((step) => step.body.trim()).map((step) => ({ body: step.body, videoUrl: step.videoUrl })),
        }),
      });
      router.push(`/recipe/${result.slug}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish that recipe.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.title}>New recipe</Text>
      <TextInput style={styles.input} placeholder="Title" placeholderTextColor={colors.muted} value={title} onChangeText={setTitle} />
      <TextInput style={[styles.input, styles.area]} multiline placeholder="Headnote" placeholderTextColor={colors.muted} value={description} onChangeText={setDescription} />
      <Button label={busy ? "Working…" : "Add photos or video"} onPress={() => void pick()} tone="ghost" />
      <View style={styles.grid}>
        {slides.map((slide, index) => (
          <View key={`${slide.url}-${index}`} style={styles.tile}>
            <Image source={{ uri: slide.local || slide.url }} style={styles.thumb} />
            <Text style={styles.badge}>{index === 0 ? "Cover" : String(index + 1)}</Text>
            <View style={styles.moves}>
              <Pressable onPress={() => move(index, -1)}><Text style={styles.move}>Earlier</Text></Pressable>
              <Pressable onPress={() => move(index, 1)}><Text style={styles.move}>Later</Text></Pressable>
              <Pressable onPress={() => setSlides(slides.filter((_, item) => item !== index))}><Text style={styles.move}>Remove</Text></Pressable>
            </View>
          </View>
        ))}
      </View>
      <Text style={styles.section}>Speak a recipe</Text>
      <TextInput style={[styles.input, styles.area]} multiline placeholder="Type or paste what you would say" placeholderTextColor={colors.muted} value={spoken} onChangeText={setSpoken} />
      <Button label="Organize" onPress={() => void organize()} tone="ghost" />
      <Text style={styles.section}>Ingredients</Text>
      <TextInput style={styles.input} placeholder="Search the catalog" placeholderTextColor={colors.muted} value={query} onChangeText={(value) => void search(value)} />
      {catalog.slice(0, 6).map((item) => (
        <Pressable key={item.name} onPress={() => setIngredients((current) => [...current.filter((row) => row.name), { amount: item.amount, unit: item.unit, name: item.name, note: item.note }])}>
          <Text style={styles.catalog}>{item.name}</Text>
        </Pressable>
      ))}
      {ingredients.map((item, index) => (
        <TextInput
          key={index}
          style={styles.input}
          placeholder="Ingredient"
          placeholderTextColor={colors.muted}
          value={item.name}
          onChangeText={(value) => setIngredients((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, name: value } : row)))}
        />
      ))}
      <Button label="Add ingredient" tone="ghost" onPress={() => setIngredients((current) => [...current, { amount: "", unit: "", name: "", note: "" }])} />
      <Text style={styles.section}>Steps</Text>
      {steps.map((step, index) => (
        <View key={index} style={{ gap: 8 }}>
          <TextInput
            style={[styles.input, styles.area]}
            multiline
            placeholder={`Step ${index + 1}`}
            placeholderTextColor={colors.muted}
            value={step.body}
            onChangeText={(value) => setSteps((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, body: value } : row)))}
          />
          <StepClipField videoUrl={step.videoUrl} onChange={(videoUrl) => setSteps((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, videoUrl } : row)))} />
        </View>
      ))}
      <Button label="Add step" tone="ghost" onPress={() => setSteps((current) => [...current, { body: "", videoUrl: "" }])} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label="Publish recipe" onPress={() => void publish()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingTop: 64, gap: 10, paddingBottom: 48 },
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
});
