import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { api } from "../../../src/api";
import { colors, fonts } from "../../../src/theme";
import type { Recipe } from "../../../src/types";
import { StepClipField } from "../../../src/step-clip";
import { Button } from "../../../src/ui";

export default function EditRecipeScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ recipe: Recipe }>(`/api/mobile/recipes/${slug}`).then((data) => {
      setRecipe(data.recipe);
      setTitle(data.recipe.title);
      setDescription(data.recipe.description);
    }).catch((err) => setError(err instanceof Error ? err.message : "Could not open that recipe."));
  }, [slug]);

  function move(index: number, direction: -1 | 1) {
    if (!recipe) return;
    const target = index + direction;
    if (target < 0 || target >= recipe.media.length) return;
    const media = recipe.media.slice();
    const [item] = media.splice(index, 1);
    media.splice(target, 0, item);
    setRecipe({ ...recipe, media });
  }

  async function save() {
    if (!recipe) return;
    setError("");
    try {
      await api(`/api/mobile/recipes/${slug}`, {
        method: "PATCH",
        body: JSON.stringify({
          title,
          description,
          media: recipe.media.map((slide) => ({ url: slide.url, kind: slide.kind })),
          prepMinutes: recipe.prep,
          cookMinutes: recipe.cook,
          servings: recipe.servings,
          difficulty: recipe.difficulty ?? "easy",
          tags: recipe.tags.join(", "),
          ingredients: recipe.ingredients,
          steps: recipe.steps.map((step) => ({ body: step.body, timerSeconds: step.timerSeconds, videoUrl: step.videoUrl ?? "" })),
        }),
      });
      router.replace(`/recipe/${slug}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save those changes.");
    }
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.back()}><Text style={styles.back}>Cancel</Text></Pressable>
      <Text style={styles.title}>Edit recipe</Text>
      <TextInput style={styles.input} value={title} onChangeText={setTitle} />
      <TextInput style={[styles.input, styles.area]} multiline value={description} onChangeText={setDescription} />
      {recipe?.media.map((slide, index) => (
        <View key={`${slide.url}-${index}`} style={styles.row}>
          <Text style={styles.slide}>{index === 0 ? "Cover" : index + 1} · {slide.kind}</Text>
          <Pressable onPress={() => move(index, -1)}><Text style={styles.back}>Earlier</Text></Pressable>
          <Pressable onPress={() => move(index, 1)}><Text style={styles.back}>Later</Text></Pressable>
        </View>
      ))}
      {recipe?.steps.map((step, index) => (
        <View key={index} style={{ gap: 8 }}>
          <TextInput
            style={[styles.input, styles.area]}
            multiline
            value={step.body}
            onChangeText={(value) => setRecipe({ ...recipe, steps: recipe.steps.map((row, rowIndex) => (rowIndex === index ? { ...row, body: value } : row)) })}
          />
          <StepClipField
            videoUrl={step.videoUrl ?? ""}
            onChange={(videoUrl) => setRecipe({ ...recipe, steps: recipe.steps.map((row, rowIndex) => (rowIndex === index ? { ...row, videoUrl } : row)) })}
          />
          {recipe.steps.length > 1 ? (
            <Pressable onPress={() => setRecipe({ ...recipe, steps: recipe.steps.filter((_, rowIndex) => rowIndex !== index) })}>
              <Text style={styles.back}>Delete step</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
      <Button
        label="Add step"
        tone="ghost"
        onPress={() => recipe && setRecipe({ ...recipe, steps: [...recipe.steps, { body: "", timerSeconds: null, videoUrl: "" }] })}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label="Save changes" onPress={() => void save()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingTop: 64, gap: 10 },
  back: { color: colors.accent, fontWeight: "600" },
  title: { fontFamily: fonts.display, fontSize: 36, color: colors.ink },
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, padding: 12, color: colors.ink },
  area: { minHeight: 100, textAlignVertical: "top" },
  row: { flexDirection: "row", gap: 12, alignItems: "center" },
  slide: { flex: 1, color: colors.ink },
  error: { color: colors.accent },
});
