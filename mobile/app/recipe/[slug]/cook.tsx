import { useKeepAwake } from "expo-keep-awake";
import { useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "../../../src/api";
import { BackButton, useScreenTop } from "../../../src/back-button";
import { useLightStatusBar, useTheme, fonts } from "../../../src/theme";
import { StepClipReel } from "../../../src/step-clip";
import { clipsOf, type Recipe } from "../../../src/types";
import { prefetchClip, prefetchRecipeClips } from "../../../src/video-cache";

export default function CookScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  useKeepAwake();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [error, setError] = useState("");
  const [index, setIndex] = useState(0);
  const top = useScreenTop();
  const insets = useSafeAreaInsets();
  useLightStatusBar();

  useEffect(() => {
    api<{ recipe: Recipe }>(`/api/mobile/recipes/${slug}`)
      .then((data) => {
        setRecipe(data.recipe);
        setError("");
        void prefetchRecipeClips(data.recipe);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "That recipe is gone."));
  }, [slug]);

  useEffect(() => {
    if (!recipe) return;
    const next = recipe.steps[index];
    const upcoming = next ? clipsOf(next).find((clip) => clip.kind !== "image") : undefined;
    if (upcoming?.videoUrl) void prefetchClip(upcoming.videoUrl);
  }, [index, recipe]);

  const steps = recipe?.steps ?? [];
  const last = steps.length;
  const body = index === 0 ? "Ingredients" : index > last ? "Done" : steps[index - 1]?.body;

  return (
    <View style={[styles.page, { paddingTop: top }]}>
      <StatusBar style="light" />
      <View style={styles.top}>
        <View style={styles.side}>
          <BackButton label="Back" tone="cook" flush />
        </View>
        <Text style={styles.name} numberOfLines={1}>{recipe?.title ?? ""}</Text>
        <View style={[styles.side, styles.sideRight]}>
          <Text style={styles.exit}>{index === 0 ? "Start" : index > last ? "Done" : `${index} / ${last}`}</Text>
        </View>
      </View>
      <View style={styles.body}>
        {error ? <Text style={styles.item}>{error}</Text> : null}
        {index === 0 ? (
          <>
            <Text style={styles.kicker}>Before you start</Text>
            <Text style={styles.title}>Ingredients</Text>
            {recipe?.ingredients.map((item, itemIndex) => (
              <Text key={itemIndex} style={styles.item}>{[item.amount, item.unit, item.name].filter(Boolean).join(" ")}</Text>
            ))}
          </>
        ) : (
          <>
            <Text style={styles.kicker}>{index > last ? "Finished" : `Step ${index}`}</Text>
            {index > 0 && index <= last && clipsOf(steps[index - 1] ?? {}).length ? (
              <StepClipReel clips={clipsOf(steps[index - 1])} nextUrl={clipsOf(steps[index] ?? {})[0]?.videoUrl} />
            ) : null}
            <Text style={styles.title}>{body}</Text>
          </>
        )}
      </View>
      <View style={[styles.nav, { paddingBottom: Math.max(16, insets.bottom) }]}>
        <Pressable onPress={() => setIndex((value) => Math.max(0, value - 1))}><Text style={styles.exit}>Back</Text></Pressable>
        <Pressable onPress={() => setIndex((value) => Math.min(last + 1, value + 1))}><Text style={styles.next}>{index > last ? "Done" : "Next"}</Text></Pressable>
      </View>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  page: { flex: 1, backgroundColor: "#121110", paddingHorizontal: 20 },
  top: { flexDirection: "row", alignItems: "center" },
  side: { width: 88, alignItems: "flex-start" },
  sideRight: { alignItems: "flex-end" },
  exit: { color: "#e7d9c9", fontWeight: "600" },
  name: { flex: 1, textAlign: "center", color: "#f6efe6", fontFamily: fonts.display, fontSize: 18 },
  body: { flex: 1, justifyContent: "center" },
  kicker: { color: "#e0ae55", letterSpacing: 1.6, textTransform: "uppercase", fontSize: 12 },
  title: { color: "#f6efe6", fontFamily: fonts.display, fontSize: 36, marginTop: 8, lineHeight: 40 },
  item: { color: "#f6efe6", fontSize: 20, marginTop: 10 },
  nav: { flexDirection: "row", justifyContent: "space-between" },
  next: { color: "#f6efe6", fontWeight: "700", fontSize: 18 },
  });
}
