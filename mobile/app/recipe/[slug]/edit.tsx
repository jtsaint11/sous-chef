import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { api } from "../../../src/api";
import { draftFromRecipe, RecipeEditor, recipePayload, type RecipeEditorValue } from "../../../src/recipe-editor";
import { colors } from "../../../src/theme";
import type { Recipe } from "../../../src/types";

export default function EditRecipeScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const [draft, setDraft] = useState<RecipeEditorValue | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ recipe: Recipe }>(`/api/mobile/recipes/${slug}`)
      .then((data) => setDraft(draftFromRecipe(data.recipe)))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not open that recipe."));
  }, [slug]);

  if (!draft) {
    return (
      <ScrollView style={styles.page} contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()}><Text style={styles.back}>Cancel</Text></Pressable>
        <Text style={styles.error}>{error || "Opening recipe…"}</Text>
      </ScrollView>
    );
  }

  return (
    <RecipeEditor
      value={draft}
      onChange={setDraft}
      heading="Edit recipe"
      submitLabel="Save changes"
      onSubmit={async () => {
        await api(`/api/mobile/recipes/${slug}`, {
          method: "PATCH",
          body: JSON.stringify(recipePayload(draft)),
        });
        router.replace(`/recipe/${slug}`);
      }}
    />
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingTop: 64, gap: 10 },
  back: { color: colors.accent, fontWeight: "600" },
  error: { color: colors.accent },
});
