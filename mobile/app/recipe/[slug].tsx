import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { api } from "../../src/api";
import { colors, fonts } from "../../src/theme";
import type { Recipe } from "../../src/types";
import { SendButton } from "../../src/send";
import { StepClipStrip } from "../../src/step-clip";
import { clipsOf } from "../../src/types";
import { BackButton, useScreenTop } from "../../src/back-button";
import { Avatar, Button, SlideView } from "../../src/ui";
import { prefetchRecipeClips } from "../../src/video-cache";

export default function RecipeScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const top = useScreenTop();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [index, setIndex] = useState(0);
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const data = await api<{ recipe: Recipe }>(`/api/mobile/recipes/${slug}`);
    setRecipe(data.recipe);
    void prefetchRecipeClips(data.recipe);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "That recipe is gone."));
  }, [slug]);

  async function like() {
    if (!recipe) return;
    await api("/api/mobile/like", { method: "POST", body: JSON.stringify({ targetType: "recipe", targetId: recipe.id, on: !recipe.liked }) });
    await load();
  }

  async function save() {
    if (!recipe) return;
    await api("/api/mobile/save", { method: "POST", body: JSON.stringify({ targetType: "recipe", targetId: recipe.id, on: true }) });
  }

  async function sendComment() {
    if (!recipe || !comment.trim()) return;
    await api("/api/mobile/comment", { method: "POST", body: JSON.stringify({ targetType: "recipe", targetId: recipe.id, body: comment }) });
    setComment("");
    await load();
  }

  async function report() {
    if (!recipe) return;
    await api("/api/mobile/report", { method: "POST", body: JSON.stringify({ targetType: "recipe", targetId: recipe.id, reason: "other" }) });
  }

  async function block() {
    if (!recipe) return;
    await api("/api/mobile/block", { method: "POST", body: JSON.stringify({ username: recipe.author.username, on: !recipe.blockedByMe }) });
    router.back();
  }

  if (!recipe) {
    return (
      <View style={[styles.page, { paddingTop: top, paddingHorizontal: 16 }]}>
        <BackButton />
        <Text style={styles.error}>{error || "Loading"}</Text>
      </View>
    );
  }

  const slides = recipe.media.length ? recipe.media : [{ url: recipe.image, kind: "image" as const }];

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      <BackButton />
      <Text style={styles.kicker}>{recipe.tags.slice(0, 3).join(" · ")}</Text>
      <Text style={styles.title}>{recipe.title}</Text>
      <Pressable style={styles.byline} onPress={() => router.push(`/user/${recipe.author.username}`)}>
        <Avatar name={recipe.author.displayName} uri={recipe.author.avatarUrl} />
        <Text style={styles.author}>{recipe.author.displayName}</Text>
      </Pressable>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={(event) => setIndex(Math.round(event.nativeEvent.contentOffset.x / width))}>
        {slides.map((slide, slideIndex) => (
          <View key={`${slide.url}-${slideIndex}`} style={{ width: width - 32 }}>
            <SlideView slide={slide} active={slideIndex === index} />
          </View>
        ))}
      </ScrollView>
      <Text style={styles.headnote}>{recipe.description}</Text>
      <Text style={styles.meta}>{recipe.prep} min prep · {recipe.cook} min cook · {recipe.servings} servings</Text>
      <View style={styles.actions}>
        <Button label={recipe.liked ? "Liked" : "Like"} tone="ghost" onPress={() => void like()} />
        <Button label="Save" tone="ghost" onPress={() => void save()} />
        <Button label="Cook" onPress={() => router.push(`/recipe/${recipe.slug}/cook`)} />
        <SendButton targetType="recipe" targetId={recipe.id} />
      </View>
      {recipe.isAuthor ? <Button label="Edit recipe" tone="ghost" onPress={() => router.push(`/recipe/${recipe.slug}/edit`)} /> : (
        <View style={styles.actions}>
          <Button label="Report" tone="ghost" onPress={() => void report()} />
          <Button label={recipe.blockedByMe ? "Unblock" : "Block"} tone="ghost" onPress={() => void block()} />
        </View>
      )}
      <Text style={styles.section}>Ingredients</Text>
      {recipe.ingredients.map((item, itemIndex) => (
        <Pressable key={`${item.name}-${itemIndex}`} onPress={() => setChecked((current) => ({ ...current, [itemIndex]: !current[itemIndex] }))}>
          <Text style={[styles.line, checked[itemIndex] && styles.checked]}>{[item.amount, item.unit, item.name, item.note].filter(Boolean).join(" ")}</Text>
        </Pressable>
      ))}
      <Text style={styles.section}>Steps</Text>
      {recipe.steps.map((step, stepIndex) => (
        <View key={stepIndex}>
          <Text style={styles.step}>{stepIndex + 1}. {step.body}</Text>
          <StepClipStrip clips={clipsOf(step)} />
        </View>
      ))}
      <Text style={styles.section}>Comments</Text>
      {recipe.comments.map((item) => (
        <Text key={item.id} style={styles.line}>{item.displayName}: {item.body}</Text>
      ))}
      <TextInput style={styles.input} placeholder="Add a comment" placeholderTextColor={colors.muted} value={comment} onChangeText={setComment} />
      <Button label="Comment" onPress={() => void sendComment()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 48, gap: 8 },
  kicker: { color: colors.muted, letterSpacing: 1.4, textTransform: "uppercase", fontSize: 11, fontWeight: "700" },
  title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink, lineHeight: 42 },
  byline: { flexDirection: "row", alignItems: "center", gap: 10 },
  author: { fontWeight: "600", color: colors.ink },
  headnote: { fontFamily: fonts.displayItalic, fontSize: 20, color: colors.ink, lineHeight: 28 },
  meta: { color: colors.muted },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  section: { fontFamily: fonts.display, fontSize: 28, color: colors.ink, marginTop: 12 },
  line: { color: colors.ink, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.line },
  checked: { color: colors.muted, textDecorationLine: "line-through" },
  step: { color: colors.ink, lineHeight: 22, marginBottom: 8 },
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, padding: 12, color: colors.ink },
  error: { color: colors.accent },
});
