import { useKeepAwake } from "expo-keep-awake";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "../../../src/api";
import { BackButton, useScreenTop } from "../../../src/back-button";
import { fonts } from "../../../src/theme";
import { StepClipReel } from "../../../src/step-clip";
import { clipsOf, type Recipe } from "../../../src/types";

export default function CookScreen() {
  useKeepAwake();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [index, setIndex] = useState(0);
  const top = useScreenTop();

  useEffect(() => {
    api<{ recipe: Recipe }>(`/api/mobile/recipes/${slug}`).then((data) => setRecipe(data.recipe)).catch(() => undefined);
  }, [slug]);

  const steps = recipe?.steps ?? [];
  const last = steps.length;
  const body = index === 0 ? "Ingredients" : index > last ? "Done" : steps[index - 1]?.body;

  return (
    <View style={[styles.page, { paddingTop: top }]}>
      <View style={styles.top}>
        <BackButton label="Back" tone="cook" flush />
        <Text style={styles.name} numberOfLines={1}>{recipe?.title ?? ""}</Text>
        <Text style={styles.exit}>{index === 0 ? "Start" : index > last ? "Done" : `${index} / ${last}`}</Text>
      </View>
      <View style={styles.body}>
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
      <View style={styles.nav}>
        <Pressable onPress={() => setIndex((value) => Math.max(0, value - 1))}><Text style={styles.exit}>Back</Text></Pressable>
        <Pressable onPress={() => setIndex((value) => Math.min(last + 1, value + 1))}><Text style={styles.next}>{index > last ? "Done" : "Next"}</Text></Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#121110", paddingHorizontal: 20 },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  exit: { color: "#e7d9c9", fontWeight: "600" },
  name: { flex: 1, textAlign: "center", color: "#f6efe6", fontFamily: fonts.display, fontSize: 18 },
  body: { flex: 1, justifyContent: "center" },
  kicker: { color: "#e0ae55", letterSpacing: 1.6, textTransform: "uppercase", fontSize: 12 },
  title: { color: "#f6efe6", fontFamily: fonts.display, fontSize: 36, marginTop: 8, lineHeight: 40 },
  item: { color: "#f6efe6", fontSize: 20, marginTop: 10 },
  nav: { flexDirection: "row", justifyContent: "space-between", paddingBottom: 36 },
  next: { color: "#f6efe6", fontWeight: "700", fontSize: 18 },
});
