import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { api } from "../../src/api";
import { useTheme, fonts } from "../../src/theme";
import type { Recipe } from "../../src/types";
import { SendButton } from "../../src/send";
import { StepClipStrip } from "../../src/step-clip";
import { clipsOf } from "../../src/types";
import { BackButton, useScreenTop } from "../../src/back-button";
import { Avatar, Button, SlideView } from "../../src/ui";
import { List, MessageCircle, ListOrdered, ShoppingBag } from "lucide-react-native";
import { OverflowMenu } from "../../src/overflow-menu";
import { ServingsScale } from "../../src/servings-scale";
import { groupedIngredients, ingredientLine, scaleIngredient } from "../../src/quantity";
import { LikeHat, likeHaptic } from "../../src/like-hat";
import { SaveBook, saveHaptic } from "../../src/save-book";
import { prefetchRecipeMedia } from "../../src/video-cache";
import { RemixAttribution, RemixButton, RemixList } from "../../src/remix";
import { Linking } from "react-native";
import { ReportLink, SafetyFooter } from "../../src/safety";
import { useSession } from "../../src/session";
import { DeleteContent } from "../../src/delete-content";

export default function RecipeScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { slug, from } = useLocalSearchParams<{ slug: string; from?: string }>();
  const published = (Array.isArray(from) ? from[0] : from) === "publish";
  const router = useRouter();
  const { width } = useWindowDimensions();
  const top = useScreenTop();
  const { user } = useSession();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [index, setIndex] = useState(0);
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [scale, setScale] = useState(1);
  const [groceryNote, setGroceryNote] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function load() {
    const data = await api<{ recipe: Recipe }>(`/api/mobile/recipes/${slug}`);
    setRecipe(data.recipe);
    void prefetchRecipeMedia(data.recipe);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "That recipe is gone."));
  }, [slug]);

  async function like() {
    if (!recipe) return;
    const on = !recipe.liked;
    setRecipe({ ...recipe, liked: on, likeCount: Math.max(0, recipe.likeCount + (on ? 1 : -1)) });
    likeHaptic(on);
    try {
      await api("/api/mobile/like", { method: "POST", body: JSON.stringify({ targetType: "recipe", targetId: recipe.id, on }) });
      await load();
    } catch {
      await load();
    }
  }

  async function save() {
    if (!recipe) return;
    const on = !recipe.bookmarked;
    setRecipe({ ...recipe, bookmarked: on });
    saveHaptic(on);
    try {
      await api("/api/mobile/save", { method: "POST", body: JSON.stringify({ targetType: "recipe", targetId: recipe.id, on }) });
    } catch {
      await load();
    }
  }

  async function sendComment() {
    if (!recipe || !comment.trim()) return;
    await api("/api/mobile/comment", { method: "POST", body: JSON.stringify({ targetType: "recipe", targetId: recipe.id, body: comment }) });
    setComment("");
    await load();
  }

  if (!recipe) {
    return (
      <View style={[styles.page, { paddingTop: top, paddingHorizontal: 16 }]}>
        <BackButton onPress={published ? () => router.replace(user ? "/(tabs)/profile" : "/(tabs)") : undefined} />
        <Text style={styles.error}>{error || "Loading"}</Text>
      </View>
    );
  }

  const slides = recipe.media.length ? recipe.media : recipe.image ? [{ url: recipe.image, kind: "image" as const }] : [];

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      <View style={styles.topBar}>
        <BackButton onPress={published ? () => router.replace("/(tabs)/profile") : undefined} />
        {recipe.isAuthor ? (
          <OverflowMenu
            label="Recipe options"
            items={[
              { label: "Edit recipe", onPress: () => router.push(`/recipe/${recipe.slug}/edit`) },
              {
                label: recipe.visibility === "private" ? "Make public" : "Keep private",
                onPress: () => {
                  void api(`/api/mobile/recipes/${recipe.slug}`, {
                    method: "PATCH",
                    body: JSON.stringify({ visibility: recipe.visibility === "private" ? "public" : "private" }),
                  }).then(() => load());
                },
              },
              { label: "Delete", danger: true, onPress: () => setConfirmDelete(true) },
            ]}
          />
        ) : (
          <View />
        )}
      </View>
      <Text style={styles.kicker}>{recipe.visibility === "private" ? "Private recipe" : "Recipe"}</Text>
      <Text style={styles.title}>{recipe.title}</Text>
      <Pressable style={styles.byline} onPress={() => router.push(`/user/${recipe.author.username}`)}>
        <Avatar name={recipe.author.displayName} uri={recipe.author.avatarUrl} />
        <View>
          <Text style={styles.author}>{recipe.author.displayName}</Text>
          <Text style={styles.handle}>@{recipe.author.username}</Text>
        </View>
      </Pressable>
      {slides.length ? (
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={(event) => setIndex(Math.round(event.nativeEvent.contentOffset.x / Math.max(1, width - 32)))}
        >
          {slides.map((slide, slideIndex) => (
            <View key={`${slide.url}-${slideIndex}`} style={{ width: width - 32 }}>
              <SlideView slide={slide} active={slideIndex === index} warm={slideIndex === index || slideIndex === index + 1} />
            </View>
          ))}
        </ScrollView>
      ) : (
        <View style={{ minHeight: 280, justifyContent: "flex-end", backgroundColor: colors.chip, padding: 20, borderRadius: 16 }}>
          <Text style={styles.kicker}>{recipe.visibility === "private" ? "Private recipe" : "Recipe"}</Text>
          <Text style={styles.title}>{recipe.title}</Text>
        </View>
      )}
      {recipe.sourceUrl || recipe.sourceCreatorName || recipe.sourcePlatform ? (
        <Pressable onPress={() => recipe.sourceUrl ? void Linking.openURL(recipe.sourceUrl) : undefined}>
          <Text style={styles.meta}>
            Originally from {recipe.sourceCreatorName || recipe.sourcePlatform || "the source"}
            {recipe.sourceUrl ? " · View original" : ""}
          </Text>
        </Pressable>
      ) : null}
      <Text style={styles.headnote}>{recipe.description}</Text>
      <Text style={styles.meta}>{recipe.prep} min prep · {recipe.cook} min cook · {recipe.servings} servings</Text>
      <Text style={styles.meta}>{(recipe.cookCount ?? 0) === 1 ? "1 person cooked this" : `${recipe.cookCount ?? 0} people cooked this`}</Text>
      <ServingsScale servings={recipe.servings} scale={scale} onChange={setScale} />
      {recipe.parent ? <RemixAttribution slug={recipe.parent.slug} title={recipe.parent.title} username={recipe.parent.username} /> : null}
      <View style={styles.actions}>
        <Pressable accessibilityLabel={recipe.liked ? "Unlike" : "Like"} onPress={() => void like()} style={styles.like}>
          <LikeHat liked={recipe.liked} color={colors.ink} size={22} />
          <Text style={[styles.likeCount, recipe.liked ? { color: "#E85D04" } : null]}>{recipe.likeCount}</Text>
        </Pressable>
        <Pressable accessibilityLabel={recipe.bookmarked ? "Unsave" : "Save"} onPress={() => void save()} style={styles.like}>
          <SaveBook saved={Boolean(recipe.bookmarked)} color={colors.ink} size={22} />
        </Pressable>
        <Button label="Cook" onPress={() => router.push(`/recipe/${recipe.slug}/cook?scale=${scale}`)} />
        <RemixButton slug={recipe.slug} />
        <Pressable
          accessibilityLabel="Add to grocery list"
          style={styles.groceryBtn}
          onPress={() => {
            void api<{ message?: string }>("/api/mobile/grocery-list/add-recipe", {
              method: "POST",
              body: JSON.stringify({ slug: recipe.slug, recipeId: recipe.id, scale }),
            })
              .then((data) => setGroceryNote(data.message || "Added to grocery list"))
              .catch((err) => setGroceryNote(err instanceof Error ? err.message : "Could not add that recipe."));
          }}
        >
          <ShoppingBag size={15} color={colors.ink} />
          <Text style={styles.groceryText}>Grocery</Text>
        </Pressable>
        <SendButton targetType="recipe" targetId={recipe.id} />
      </View>
      {groceryNote ? <Text style={styles.meta}>{groceryNote}</Text> : null}
      {recipe.isAuthor ? (
        <DeleteContent
          kind="recipe"
          endpoint={`/api/mobile/recipes/${recipe.slug}`}
          hideTrigger
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          onDeleted={() => router.replace(`/user/${recipe.author.username}`)}
        />
      ) : null}
      <View style={styles.card}>
        <View style={styles.cardHead}>
          <List size={18} color={colors.accent} strokeWidth={1.8} />
          <Text style={styles.cardTitle}>Ingredients</Text>
          <Text style={styles.badge}>{recipe.ingredients.length} {recipe.ingredients.length === 1 ? "item" : "items"}</Text>
        </View>
        {groupedIngredients(recipe.ingredients).map((group) => (
          <View key={group.name || "ingredients"}>
            {group.name ? <Text style={styles.kicker}>{group.name}</Text> : null}
            {group.items.map((item) => {
              const itemIndex = recipe.ingredients.indexOf(item);
              const scaled = scaleIngredient(item, scale);
              return (
                <Pressable key={`${item.name}-${itemIndex}`} onPress={() => setChecked((current) => ({ ...current, [itemIndex]: !current[itemIndex] }))}>
                  <Text style={[styles.line, checked[itemIndex] && styles.checked]}>{ingredientLine(scaled)}</Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <View style={styles.stepsSection}>
        <View style={styles.cardHead}>
          <ListOrdered size={18} color={colors.accent} strokeWidth={1.8} />
          <Text style={styles.cardTitle}>Steps</Text>
          <Text style={styles.badge}>{recipe.steps.length} {recipe.steps.length === 1 ? "step" : "steps"}</Text>
        </View>
        {recipe.steps.map((step, stepIndex) => {
          const clips = clipsOf(step);
          return (
            <View key={stepIndex} style={[styles.stepRow, stepIndex < recipe.steps.length - 1 ? styles.stepDivider : null]}>
              <View style={styles.stepHead}>
                <Text style={styles.stepNum}>{String(stepIndex + 1).padStart(2, "0")}</Text>
                <View style={styles.stepCopy}>
                  {step.title ? <Text style={styles.stepTitle}>{step.title}</Text> : null}
                  <Text style={styles.step}>{step.body}</Text>
                  {step.note ? <Text style={styles.meta}>{step.note}</Text> : null}
                  {step.timerSeconds ? <Text style={styles.timer}>Timer {Math.floor(step.timerSeconds / 60)}:{(step.timerSeconds % 60).toString().padStart(2, "0")}</Text> : null}
                </View>
              </View>
              {clips.length ? <StepClipStrip clips={clips} /> : null}
            </View>
          );
        })}
      </View>
      <RemixList slug={recipe.slug} remixes={recipe.remixes ?? []} />
      <View style={styles.card}>
        <View style={styles.cardHead}>
          <MessageCircle size={18} color={colors.accent} strokeWidth={1.8} />
          <Text style={styles.cardTitle}>Comments</Text>
          <Text style={styles.badge}>{recipe.comments.length} {recipe.comments.length === 1 ? "comment" : "comments"}</Text>
        </View>
        {recipe.comments.map((item) => (
          <View key={item.id}>
            <Text style={styles.line}>{item.displayName}: {item.body}</Text>
            {user && item.username !== user.username ? <ReportLink targetType="comment" targetId={item.id} /> : null}
          </View>
        ))}
        <TextInput style={styles.input} placeholder="Add a comment" placeholderTextColor={colors.muted} value={comment} onChangeText={setComment} />
        <Button label="Comment" onPress={() => void sendComment()} />
      </View>
      {recipe.tags.length ? (
        <View style={styles.tags}>
          {recipe.tags.map((tag) => (
            <Text key={tag} style={styles.tag}>
              {tag.replace(/-/g, " ")}
            </Text>
          ))}
        </View>
      ) : null}
      {recipe.isAuthor ? null : (
        <SafetyFooter
          targetType="recipe"
          targetId={recipe.id}
          username={recipe.author.username}
          blocked={recipe.blockedByMe}
          onDone={() => {
            if (recipe.blockedByMe) void load();
            else router.back();
          }}
        />
      )}
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 48, gap: 8 },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  kicker: { color: colors.muted, letterSpacing: 1.6, textTransform: "uppercase", fontSize: 11, fontWeight: "700" },
  title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink, lineHeight: 40, letterSpacing: -0.8 },
  byline: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  author: { fontFamily: fonts.display, fontSize: 18, color: colors.ink },
  handle: { color: colors.muted, fontSize: 13, marginTop: 2 },
  headnote: { fontFamily: fonts.displayItalic, fontSize: 20, color: colors.ink, lineHeight: 28 },
  meta: { color: colors.muted },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" },
  like: { minHeight: 40, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 8 },
  likeCount: { color: colors.ink, fontSize: 14, fontWeight: "600" },
  card: { marginTop: 22, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 16, gap: 8 },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 8, borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 10, marginBottom: 4 },
  cardTitle: { flex: 1, fontFamily: fonts.display, fontSize: 24, color: colors.ink },
  badge: { color: colors.muted, backgroundColor: colors.chip, overflow: "hidden", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4, fontSize: 11, fontWeight: "700" },
  line: { color: colors.ink, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.line },
  checked: { color: colors.muted, textDecorationLine: "line-through" },
  stepsSection: { marginTop: 22, gap: 0 },
  stepRow: { paddingVertical: 18, gap: 12 },
  stepHead: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  stepDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  stepNum: { width: 28, paddingTop: 2, fontFamily: fonts.display, fontSize: 22, lineHeight: 24, color: colors.accent },
  stepCopy: { flex: 1, minWidth: 0, paddingTop: 1 },
  stepTitle: { color: colors.ink, fontFamily: fonts.display, fontSize: 22, lineHeight: 26, marginBottom: 4 },
  step: { color: colors.ink, fontSize: 17, lineHeight: 25 },
  timer: { color: colors.muted, fontSize: 13, marginTop: 6 },
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, padding: 12, color: colors.ink },
  error: { color: colors.accent },
  groceryBtn: { minHeight: 36, borderRadius: 999, backgroundColor: colors.chip, paddingHorizontal: 10, flexDirection: "row", alignItems: "center", gap: 6 },
  groceryText: { color: colors.ink, fontWeight: "700", fontSize: 13 },
  tags: { marginTop: 18, flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tag: { overflow: "hidden", borderRadius: 999, backgroundColor: colors.chip, color: colors.muted, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12, fontWeight: "700", textTransform: "capitalize" },
  });
}
