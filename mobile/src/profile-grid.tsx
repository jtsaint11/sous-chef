import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { useTheme } from "./theme";
import { RecipeThumb } from "./thumb";

export function ProfileGrid({
  recipes,
}: {
  recipes: { slug: string; image: string; video?: boolean }[];
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  const { width } = useWindowDimensions();
  const tile = width / 3;

  return (
    <View style={styles.grid}>
      {recipes.map((recipe) => (
        <Pressable key={recipe.slug} style={{ width: tile }} onPress={() => router.push(`/recipe/${recipe.slug}`)}>
          <RecipeThumb uri={recipe.image} video={recipe.video} style={{ width: tile, aspectRatio: 3 / 4, backgroundColor: colors.chip }} />
        </Pressable>
      ))}
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 16, marginHorizontal: -16 },
  });
}
