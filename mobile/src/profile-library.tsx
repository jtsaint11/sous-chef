import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ProfileGrid } from "./profile-grid";
import { useTheme } from "./theme";

type RecipeCard = { id: string; slug: string; title: string; image: string; video?: boolean; remixed?: boolean };

export function ProfileLibrary({ recipes }: { recipes: RecipeCard[] }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [tab, setTab] = useState<"recipes" | "remixes">("recipes");
  const originals = recipes.filter((recipe) => !recipe.remixed);
  const remixes = recipes.filter((recipe) => recipe.remixed);
  const shown = tab === "remixes" ? remixes : originals;

  return (
    <View>
      <View style={styles.tabs}>
        <Pressable onPress={() => setTab("recipes")} style={styles.tab}>
          <Text style={[styles.label, tab === "recipes" ? styles.on : null]}>Recipes</Text>
        </Pressable>
        <Pressable onPress={() => setTab("remixes")} style={styles.tab}>
          <Text style={[styles.label, tab === "remixes" ? styles.on : null]}>Remixes</Text>
        </Pressable>
      </View>
      {shown.length ? <ProfileGrid recipes={shown} /> : <Text style={styles.empty}>{tab === "remixes" ? "No remixes yet." : "No recipes yet."}</Text>}
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    tabs: { flexDirection: "row", marginTop: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
    tab: { flex: 1, alignItems: "center", paddingVertical: 10 },
    label: { color: colors.muted, fontWeight: "700", fontSize: 14 },
    on: { color: colors.ink },
    empty: { marginTop: 20, color: colors.muted },
  });
}
