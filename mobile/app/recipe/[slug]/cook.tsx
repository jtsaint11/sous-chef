import { useKeepAwake } from "expo-keep-awake";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "../../../src/api";
import { BackButton, useScreenTop } from "../../../src/back-button";
import { useLightStatusBar, useTheme, fonts } from "../../../src/theme";
import { StepClipReel } from "../../../src/step-clip";
import { clipsOf, type Recipe } from "../../../src/types";
import { prefetchClip, prefetchRecipeClips } from "../../../src/video-cache";
import { ServingsScale } from "../../../src/servings-scale";
import { clampScale, groupedIngredients, ingredientLine, scaleIngredient } from "../../../src/quantity";
import { CookedItPrompt } from "../../../src/cooked-it-prompt";

export default function CookScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  useKeepAwake();
  const { slug, scale: scaleParam } = useLocalSearchParams<{ slug: string; scale?: string }>();
  const [scale, setScale] = useState(() => clampScale(Array.isArray(scaleParam) ? scaleParam[0] : scaleParam ?? 1));
  const router = useRouter();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [error, setError] = useState("");
  const [index, setIndex] = useState(0);
  const top = useScreenTop();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  useLightStatusBar();

  useEffect(() => {
    api<{ recipe: Recipe }>(`/api/mobile/recipes/${slug}`)
      .then((data) => {
        setRecipe(data.recipe);
        setError("");
        void prefetchRecipeClips(data.recipe, 0);
        void api("/api/mobile/cook-event", { method: "POST", body: JSON.stringify({ recipeId: data.recipe.id, phase: "start", source: "cook_mode" }) }).catch(() => undefined);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "That recipe is gone."));
  }, [slug]);

  useEffect(() => {
    if (!recipe) return;
    const next = recipe.steps[index];
    const upcoming = next ? clipsOf(next).find((clip) => clip.kind !== "image") : undefined;
    if (upcoming?.videoUrl) void prefetchClip(upcoming.videoUrl);
    if (recipe) {
      void api("/api/mobile/cook-event", { method: "POST", body: JSON.stringify({ recipeId: recipe.id, phase: "progress", stepIndex: index, source: "cook_mode" }) }).catch(() => undefined);
    }
  }, [index, recipe]);

  const steps = recipe?.steps ?? [];
  const last = steps.length;
  const current = index > 0 && index <= last ? steps[index - 1] : null;
  const body = index === 0 ? "Ingredients" : index > last ? "Done" : current?.title || current?.body;
  const clips = index > 0 && index <= last ? clipsOf(steps[index - 1] ?? {}) : [];
  const hasMedia = clips.length > 0;
  const mediaHeight = Math.round(Math.min(height * 0.44, 400));
  const progress = last + 1 <= 0 ? 0 : Math.min(1, index / (last + 1));
  const finished = index > last;

  return (
    <View style={[styles.page, { paddingTop: top }]}>
      <StatusBar style="light" />
      <View style={styles.top}>
        <View style={styles.side}>
          <BackButton label="Back" tone="cook" flush />
        </View>
        <Text style={styles.name} numberOfLines={1}>{recipe?.title ?? ""}</Text>
        <View style={[styles.side, styles.sideRight]}>
          <Text style={styles.exit}>{index === 0 ? "Start" : finished ? "Done" : `${index} / ${last}`}</Text>
        </View>
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${Math.max(6, progress * 100)}%` }]} />
      </View>
      <ScrollView
        style={styles.body}
        contentContainerStyle={[styles.bodyContent, !hasMedia && index !== 0 ? styles.bodyCentered : null]}
        showsVerticalScrollIndicator={false}
      >
        {error ? <Text style={styles.item}>{error}</Text> : null}
        {index === 0 ? (
          <>
            <Text style={styles.kicker}>Before you start</Text>
            <Text style={styles.title}>Ingredients</Text>
            {recipe ? (
              <View style={{ marginTop: 16 }}>
                <ServingsScale servings={recipe.servings} scale={scale} onChange={setScale} tone="cook" />
              </View>
            ) : null}
            {groupedIngredients(recipe?.ingredients ?? []).map((group) => (
              <View key={group.name || "ingredients"}>
                {group.name ? <Text style={styles.kicker}>{group.name}</Text> : null}
                {group.items.map((item, itemIndex) => (
                  <Text key={`${item.name}-${itemIndex}`} style={styles.item}>{ingredientLine(scaleIngredient(item, scale))}</Text>
                ))}
              </View>
            ))}
          </>
        ) : (
          <>
            {hasMedia ? (
              <View style={[styles.mediaCard, { height: mediaHeight }]}>
                <StepClipReel clips={clips} nextUrl={clipsOf(steps[index] ?? {})[0]?.videoUrl} />
              </View>
            ) : null}
            {finished && recipe ? (
              <CookedItPrompt recipeId={recipe.id} slug={recipe.slug} title={recipe.title} tone="cook" onPrivate={() => router.back()} />
            ) : (
              <>
                <Text style={[styles.kicker, hasMedia ? styles.kickerAfterMedia : null, !hasMedia ? styles.centerText : null]}>{finished ? "Finished" : `Step ${index}`}</Text>
                <Text style={[styles.title, !hasMedia ? styles.centerText : null]}>{body}</Text>
                {current?.title && current.body && current.body !== current.title ? <Text style={[styles.item, !hasMedia ? styles.centerText : null]}>{current.body}</Text> : null}
                {current?.note ? <Text style={[styles.item, !hasMedia ? styles.centerText : null]}>{current.note}</Text> : null}
              </>
            )}
          </>
        )}
      </ScrollView>
      <View style={[styles.nav, { paddingBottom: Math.max(16, insets.bottom) }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => setIndex((value) => Math.max(0, value - 1))}
          style={[styles.navBtn, styles.navBack, index === 0 && styles.navDisabled]}
          disabled={index === 0}
        >
          <Text style={styles.navBackText}>Back</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={finished ? "Done" : "Next"}
          onPress={() => {
            if (finished) {
              if (recipe) {
                void api("/api/mobile/cook-event", { method: "POST", body: JSON.stringify({ recipeId: recipe.id, phase: "complete", source: "cook_mode" }) }).catch(() => undefined);
              }
              router.back();
              return;
            }
            const next = Math.min(last + 1, index + 1);
            if (next > last && recipe) {
              void api("/api/mobile/cook-event", { method: "POST", body: JSON.stringify({ recipeId: recipe.id, phase: "complete", source: "cook_mode" }) }).catch(() => undefined);
            }
            setIndex((value) => Math.min(last + 1, value + 1));
          }}
          style={[styles.navBtn, styles.navNext]}
        >
          <Text style={styles.navNextText}>{finished ? "Done" : "Next"}</Text>
        </Pressable>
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
  progressTrack: { height: 3, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.12)", marginTop: 14, overflow: "hidden" },
  progressFill: { height: 3, borderRadius: 999, backgroundColor: "#E65F29" },
  body: { flex: 1 },
  bodyContent: { paddingTop: 18, paddingBottom: 16, flexGrow: 1 },
  bodyCentered: { justifyContent: "center", paddingTop: 0 },
  centerText: { textAlign: "center" },
  mediaCard: { width: "100%", borderRadius: 20, overflow: "hidden", backgroundColor: "#1c1917", borderWidth: 1, borderColor: "rgba(255,255,255,0.08)" },
  kicker: { color: "#E65F29", letterSpacing: 1.6, textTransform: "uppercase", fontSize: 12, fontWeight: "700" },
  kickerAfterMedia: { marginTop: 18 },
  title: { color: "#f6efe6", fontFamily: fonts.display, fontSize: 28, marginTop: 8, lineHeight: 34 },
  item: { color: "#f6efe6", fontSize: 20, marginTop: 10 },
  nav: { flexDirection: "row", justifyContent: "space-between", gap: 12, paddingTop: 12 },
  navBtn: { flex: 1, minHeight: 52, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  navBack: { borderWidth: 1, borderColor: "rgba(246,239,230,0.28)", backgroundColor: "rgba(255,255,255,0.06)" },
  navNext: { backgroundColor: "#E65F29" },
  navDisabled: { opacity: 0.4 },
  navBackText: { color: "#f6efe6", fontWeight: "700", fontSize: 17 },
  navNextText: { color: "#fff", fontWeight: "700", fontSize: 17 },
  });
}
