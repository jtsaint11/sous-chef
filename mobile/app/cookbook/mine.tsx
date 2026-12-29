import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { api } from "../../src/api";
import { RecipeThumb } from "../../src/thumb";
import { useTheme, fonts } from "../../src/theme";
import { BackButton, useScreenTop } from "../../src/back-button";
import { Button } from "../../src/ui";

type OwnRecipe = { id: string; slug: string; title: string; image: string; video: boolean };

export default function MyRecipesScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  const [recipes, setRecipes] = useState<OwnRecipe[] | null>(null);
  const top = useScreenTop();

  useEffect(() => {
    api<{ mine: { recipes: OwnRecipe[] } }>("/api/mobile/cookbook")
      .then((data) => setRecipes(data.mine?.recipes ?? []))
      .catch(() => setRecipes([]));
  }, []);

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      <BackButton label="Cookbook" />
      <View style={styles.heading}>
        <Text style={styles.title}>My Recipes</Text>
        <Text style={styles.meta}>{recipes?.length ?? 0}</Text>
      </View>
      {recipes && recipes.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No recipes yet</Text>
          <Text style={styles.meta}>The recipes you publish land here, newest first.</Text>
          <Button label="Create your first recipe" onPress={() => router.push("/(tabs)/create")} />
        </View>
      ) : (
        <View style={styles.grid}>
          {(recipes ?? []).map((recipe) => (
            <Pressable key={recipe.id} style={styles.tile} onPress={() => router.push(`/recipe/${recipe.slug}`)}>
              {recipe.image ? <RecipeThumb uri={recipe.image} video={recipe.video} style={styles.image} /> : (
                <View style={[styles.image, { justifyContent: "flex-end", padding: 8, backgroundColor: colors.chip }]}>
                  <Text style={{ fontFamily: fonts.display, color: colors.ink }} numberOfLines={3}>{recipe.title}</Text>
                </View>
              )}
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 40 },
  heading: { marginTop: 12, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink },
  meta: { color: colors.muted },
  empty: { marginTop: 28, gap: 10 },
  emptyTitle: { fontFamily: fonts.display, fontSize: 28, color: colors.ink },
  grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 16 },
  tile: { width: "33.33%", padding: 1 },
  image: { width: "100%", aspectRatio: 1, backgroundColor: colors.chip },
  });
}
