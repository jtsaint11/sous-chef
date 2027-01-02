import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { api } from "../../../src/api";
import { BackButton, useScreenTop } from "../../../src/back-button";
import { draftFromRecipe, RecipeEditor, recipePayload, type RecipeEditorValue } from "../../../src/recipe-editor";
import { useTheme } from "../../../src/theme";
import type { Recipe } from "../../../src/types";

export default function EditRecipeScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const [draft, setDraft] = useState<RecipeEditorValue | null>(null);
  const [error, setError] = useState("");
  const top = useScreenTop();

  useEffect(() => {
    api<{ recipe: Recipe }>(`/api/mobile/recipes/${slug}`)
      .then((data) => setDraft(draftFromRecipe(data.recipe)))
      .catch((err) => setError(err instanceof Error ? err.message : "Could not open that recipe."));
  }, [slug]);

  if (!draft) {
    return (
      <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
        <BackButton label="Cancel" />
        <Text style={styles.error}>{error || "Opening recipe…"}</Text>
      </ScrollView>
    );
  }

  return (
    <RecipeEditor
      value={draft}
      onChange={setDraft}
      heading="Edit recipe"
      showBack
      submitLabel="Save changes"
      onSubmit={async () => {
        await api(`/api/mobile/recipes/${slug}`, {
          method: "PATCH",
          body: JSON.stringify(recipePayload(draft)),
        });
        router.replace(`/recipe/${slug}?from=publish`);
      }}
    />
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, gap: 10 },
  error: { color: colors.accent },
  });
}
