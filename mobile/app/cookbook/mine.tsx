import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { api, mediaUrl } from "../../src/api";
import { colors, fonts } from "../../src/theme";
import { Button } from "../../src/ui";

type OwnRecipe = { id: string; slug: string; title: string; image: string; video: boolean };

export default function MyRecipesScreen() {
  const router = useRouter();
  const [recipes, setRecipes] = useState<OwnRecipe[] | null>(null);

  useEffect(() => {
    api<{ mine: { recipes: OwnRecipe[] } }>("/api/mobile/cookbook")
      .then((data) => setRecipes(data.mine?.recipes ?? []))
      .catch(() => setRecipes([]));
  }, []);

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.back()}><Text style={styles.back}>Cookbook</Text></Pressable>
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
              <Image
                source={{ uri: mediaUrl(recipe.video && recipe.image.startsWith("/api/media/") ? `${recipe.image}/poster` : recipe.image) }}
                style={styles.image}
                contentFit="cover"
              />
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingTop: 64, paddingBottom: 40 },
  back: { color: colors.accent, fontWeight: "600" },
  heading: { marginTop: 12, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink },
  meta: { color: colors.muted },
  empty: { marginTop: 28, gap: 10 },
  emptyTitle: { fontFamily: fonts.display, fontSize: 28, color: colors.ink },
  grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 16 },
  tile: { width: "33.33%", padding: 1 },
  image: { width: "100%", aspectRatio: 1, backgroundColor: colors.chip },
});
