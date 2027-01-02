import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { api } from "../../../src/api";
import { BackButton, useScreenTop } from "../../../src/back-button";
import { draftFromRecipe, RecipeEditor, recipePayload, type RecipeEditorValue } from "../../../src/recipe-editor";
import { useSession } from "../../../src/session";
import { useTheme } from "../../../src/theme";
import type { Recipe } from "../../../src/types";

export default function RemixRecipeScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { user } = useSession();
  const [draft, setDraft] = useState<RecipeEditorValue | null>(null);
  const [source, setSource] = useState<Recipe | null>(null);
  const [error, setError] = useState("");
  const top = useScreenTop();

  useEffect(() => {
    if (!user) {
      router.replace("/sign-in");
      return;
    }
    api<{ recipe: Recipe }>(`/api/mobile/recipes/${slug}`)
      .then((data) => {
        setSource(data.recipe);
        setDraft(draftFromRecipe(data.recipe));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not open that recipe."));
  }, [slug, user, router]);

  if (!draft || !source) {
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
      heading="Remix this recipe"
      showBack
      helpers
      banner={
        <Pressable onPress={() => router.push(`/recipe/${source.slug}`)}>
          <Text style={styles.banner}>
            Remixing {source.title} by @{source.author.username}
          </Text>
        </Pressable>
      }
      submitLabel="Publish remix"
      onSubmit={async () => {
        const result = await api<{ slug: string }>("/api/mobile/recipes", {
          method: "POST",
          body: JSON.stringify({ ...recipePayload(draft), forkedFromId: source.id }),
        });
        router.replace(`/recipe/${result.slug}?from=publish`);
      }}
    />
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.paper },
    content: { padding: 16, gap: 10 },
    error: { color: colors.accent },
    banner: { color: colors.accent, fontWeight: "700" },
  });
}
