import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { CalendarDays, Play, ShoppingBag } from "lucide-react-native";
import { api, mediaUrl } from "../../src/api";
import { useTheme, fonts } from "../../src/theme";
import { useScreenTop } from "../../src/back-button";
import { Button } from "../../src/ui";
import { Image } from "expo-image";
import { OpenBookIcon } from "../../src/save-book";
import { RecipeThumb } from "../../src/thumb";

type Collection = { id: string; name: string; count: number; covers: string[] };
type Saved = {
  kind: "recipe" | "post";
  id: string;
  title: string;
  image: string;
  video?: boolean;
  href: string;
  slug?: string;
  note: string;
  username: string;
  displayName?: string;
  minutes?: number;
  tags?: string[];
};
type OwnRecipe = { id: string; slug: string; title: string; image: string; video: boolean };
type WeekPreview = {
  dinners: { id: string }[];
  tonight: { recipe: { title: string; slug: string }; servings: number } | null;
};

const PRESETS = [
  { id: "all", label: "All" },
  { id: "quick", label: "Quick" },
  { id: "dinner", label: "Dinner" },
  { id: "baking", label: "Baking" },
];

export default function CookbookScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [mine, setMine] = useState<OwnRecipe[]>([]);
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState<"recent" | "fastest">("recent");
  const [error, setError] = useState("");
  const [groceryNote, setGroceryNote] = useState("");
  const [week, setWeek] = useState<WeekPreview | null>(null);
  const top = useScreenTop();

  const load = useCallback(async () => {
    try {
      const data = await api<{ collections: Collection[]; saved: Saved[]; mine: { recipes: OwnRecipe[] } }>("/api/mobile/cookbook");
      setCollections(data.collections);
      setSaved(data.saved);
      setMine(data.mine?.recipes ?? []);
      const plan = await api<WeekPreview>("/api/mobile/weekly-plan").catch(() => null);
      setWeek(plan);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in to open the cookbook.");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function create() {
    if (name.trim().length < 2) return;
    await api("/api/mobile/cookbook", { method: "POST", body: JSON.stringify({ name }) });
    setName("");
    await load();
  }

  async function unsave(item: Saved) {
    await api("/api/mobile/save", { method: "POST", body: JSON.stringify({ targetType: item.kind, targetId: item.id, on: false }) });
    await load();
  }

  const tags = useMemo(() => [...new Set(saved.flatMap((item) => item.tags ?? []))].slice(0, 8), [saved]);
  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const next = saved.filter((item) => {
      const hay = `${item.title} ${item.username} ${(item.tags ?? []).join(" ")} ${item.note}`.toLowerCase();
      if (needle && !hay.includes(needle)) return false;
      if (filter === "quick") return (item.minutes ?? 0) > 0 && (item.minutes ?? 0) <= 30;
      if (filter === "dinner") return /sunday|weeknight|skillet|gumbo|pasta|chicken|salmon|dinner/.test(hay);
      if (filter === "baking") return /dessert|cake|pistachio|raspberry|bake/.test(hay);
      if (filter !== "all" && !(item.tags ?? []).includes(filter)) return false;
      return true;
    });
    if (sort === "fastest") return [...next].sort((a, b) => (a.minutes || 999) - (b.minutes || 999));
    return next;
  }, [filter, query, saved, sort]);

  function openItem(item: Saved) {
    if (item.href.startsWith("/recipes/")) router.push(`/recipe/${item.href.slice(9)}`);
    else if (item.username) router.push(`/user/${item.username}`);
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Cookbook</Text>
          <Text style={styles.kicker}>Saved plates, filed like a private kitchen magazine.</Text>
        </View>
        <Text style={styles.count}>{saved.length} saved</Text>
      </View>
      <View style={styles.headerLinks}>
        <Pressable style={styles.groceryLink} onPress={() => router.push("/week")}>
          <CalendarDays size={16} color={colors.ink} />
          <Text style={styles.groceryLinkText}>This week</Text>
        </Pressable>
        <Pressable style={styles.groceryLink} onPress={() => router.push("/grocery")}>
          <ShoppingBag size={16} color={colors.ink} />
          <Text style={styles.groceryLinkText}>Grocery List</Text>
        </Pressable>
      </View>
      <Pressable style={styles.weekCard} onPress={() => router.push("/week")}>
        <Text style={styles.weekKicker}>{week?.tonight ? "Cooking tonight" : "Sunday ritual"}</Text>
        <Text style={styles.weekTitle}>{week?.tonight ? week.tonight.recipe.title : "Pick three dinners"}</Text>
        <Text style={styles.weekBody}>
          {week?.tonight
            ? "A planned dinner is waiting. Cook it, or mark it quietly when you are done."
            : week?.dinners.length
              ? `${week.dinners.length} ${week.dinners.length === 1 ? "dinner" : "dinners"} on this week's plan.`
              : "Choose three plates from your cookbook and shop once."}
        </Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {groceryNote ? <Text style={styles.meta}>{groceryNote}</Text> : null}

      <View style={styles.row}>
        <TextInput style={styles.input} placeholder="New collection" placeholderTextColor={colors.muted} value={name} onChangeText={setName} />
        <Button label="Add" onPress={() => void create()} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.collections}>
        <Pressable style={styles.collectionCard} onPress={() => router.push("/cookbook/mine")}>
          <View style={styles.coverGrid}>
            {[0, 1, 2, 3].map((index) =>
              mine[index] ? (
                <RecipeThumb key={mine[index].id} uri={mine[index].image} video={mine[index].video} style={styles.cover} />
              ) : (
                <View key={index} style={styles.cover} />
              ),
            )}
          </View>
          <Text style={styles.collectionName}>My Recipes</Text>
          <Text style={styles.meta}>{mine.length} {mine.length === 1 ? "recipe" : "recipes"}</Text>
        </Pressable>
        {collections.map((collection) => (
          <Pressable key={collection.id} style={styles.collectionCard} onPress={() => router.push(`/cookbook/${collection.id}`)}>
            <View style={styles.coverGrid}>
              {[0, 1, 2, 3].map((index) =>
                collection.covers[index] ? (
                  <Image key={index} source={{ uri: mediaUrl(collection.covers[index]) }} style={styles.cover} contentFit="cover" />
                ) : (
                  <View key={index} style={styles.cover} />
                ),
              )}
            </View>
            <Text style={styles.collectionName}>{collection.name}</Text>
            <Text style={styles.meta}>{collection.count} saved</Text>
          </Pressable>
        ))}
      </ScrollView>

      <Text style={styles.section}>All saved</Text>
      <TextInput
        style={styles.search}
        placeholder="Search saved recipes"
        placeholderTextColor={colors.muted}
        value={query}
        onChangeText={setQuery}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
        {PRESETS.map((item) => (
          <Pressable key={item.id} onPress={() => setFilter(item.id)} style={[styles.pill, filter === item.id && styles.pillOn]}>
            <Text style={[styles.pillText, filter === item.id && styles.pillTextOn]}>{item.label}</Text>
          </Pressable>
        ))}
        {tags.map((tag) => (
          <Pressable key={tag} onPress={() => setFilter(tag)} style={[styles.pill, filter === tag && styles.pillOn]}>
            <Text style={[styles.pillText, filter === tag && styles.pillTextOn]}>{tag}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={styles.sortRow}>
        <Text style={styles.meta}>{shown.length} {shown.length === 1 ? "recipe" : "recipes"}</Text>
        <View style={styles.sort}>
          <Pressable onPress={() => setSort("recent")} style={[styles.sortBtn, sort === "recent" && styles.sortOn]}>
            <Text style={[styles.sortText, sort === "recent" && styles.sortTextOn]}>Recent</Text>
          </Pressable>
          <Pressable onPress={() => setSort("fastest")} style={[styles.sortBtn, sort === "fastest" && styles.sortOn]}>
            <Text style={[styles.sortText, sort === "fastest" && styles.sortTextOn]}>Fastest</Text>
          </Pressable>
        </View>
      </View>

      {shown.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <OpenBookIcon color={colors.accent} size={24} />
          </View>
          <Text style={styles.emptyTitle}>{saved.length ? "Nothing in this view" : "Your cookbook is waiting"}</Text>
          <Text style={styles.kicker}>
            {saved.length ? "Try another filter, or browse Discovery for a plate worth saving." : "Save a dish from Discovery and it lands here, ready to cook."}
          </Text>
          <Button label="Explore Discovery" onPress={() => router.push("/search")} />
        </View>
      ) : (
        <View style={styles.grid}>
          {shown.map((item) => (
            <View key={`${item.kind}-${item.id}`} style={styles.card}>
              <Pressable onPress={() => openItem(item)}>
                <View>
                  <RecipeThumb uri={item.image} video={Boolean(item.video)} style={styles.image} />
                  {item.video ? (
                    <View style={styles.play}>
                      <Play size={12} color="#fff" fill="#fff" />
                    </View>
                  ) : null}
                </View>
                <Text numberOfLines={2} style={styles.tileTitle}>{item.title}</Text>
                <Text style={styles.meta}>
                  @{item.username}
                  {item.minutes ? ` · ${item.minutes} min` : ""}
                </Text>
              </Pressable>
              <View style={styles.cardActions}>
                {item.slug || item.href.startsWith("/recipes/") ? (
                  <Pressable onPress={() => router.push(`/recipe/${item.slug || item.href.slice(9)}/cook`)}>
                    <Text style={styles.cook}>Cook Mode</Text>
                  </Pressable>
                ) : (
                  <View />
                )}
                {item.kind === "recipe" ? (
                  <Pressable
                    onPress={() => {
                      void api<{ message?: string }>("/api/mobile/grocery-list/add-recipe", {
                        method: "POST",
                        body: JSON.stringify({ recipeId: item.id, slug: item.slug }),
                      })
                        .then((data) => setGroceryNote(data.message || "Added to grocery list"))
                        .catch((err) => setGroceryNote(err instanceof Error ? err.message : "Could not add that recipe."));
                    }}
                  >
                    <Text style={styles.cook}>Grocery</Text>
                  </Pressable>
                ) : null}
                <Pressable onPress={() => void unsave(item)}>
                  <Text style={styles.unsave}>Unsave</Text>
                </Pressable>
              </View>
            </View>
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
    header: { flexDirection: "row", alignItems: "flex-end", gap: 12 },
    title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink },
    kicker: { marginTop: 4, fontFamily: fonts.displayItalic, fontSize: 16, color: colors.muted },
    count: { color: colors.muted, marginBottom: 6 },
    error: { color: colors.accent, marginTop: 8 },
    row: { flexDirection: "row", gap: 8, marginTop: 16, alignItems: "center" },
    input: { flex: 1, backgroundColor: colors.chip, borderRadius: 14, padding: 12, color: colors.ink },
    collections: { gap: 10, paddingVertical: 16 },
    collectionCard: { width: 148, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 18, overflow: "hidden", paddingBottom: 10 },
    coverGrid: { flexDirection: "row", flexWrap: "wrap", height: 112 },
    cover: { width: "50%", height: 56, backgroundColor: colors.chip },
    collectionName: { fontFamily: fonts.display, fontSize: 20, color: colors.ink, paddingHorizontal: 10, marginTop: 8 },
    meta: { color: colors.muted, marginTop: 2, paddingHorizontal: 10, fontSize: 12 },
    section: { marginTop: 8, fontFamily: fonts.display, fontSize: 28, color: colors.ink },
    search: { marginTop: 12, backgroundColor: colors.chip, borderRadius: 14, padding: 12, color: colors.ink },
    pills: { gap: 8, paddingVertical: 12 },
    pill: { backgroundColor: colors.chip, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
    pillOn: { backgroundColor: colors.button },
    pillText: { color: colors.ink, fontWeight: "600", textTransform: "capitalize" },
    pillTextOn: { color: colors.buttonText },
    sortRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
    sort: { flexDirection: "row", backgroundColor: colors.chip, borderRadius: 999, padding: 2 },
    sortBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
    sortOn: { backgroundColor: colors.card },
    sortText: { color: colors.muted, fontSize: 13 },
    sortTextOn: { color: colors.ink, fontWeight: "600" },
    empty: { marginTop: 20, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 22, padding: 22, gap: 10, alignItems: "center" },
    emptyIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
    emptyTitle: { fontFamily: fonts.display, fontSize: 28, color: colors.ink, textAlign: "center" },
    grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 8 },
    card: { width: "48%", borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 18, overflow: "hidden", paddingBottom: 10 },
    image: { width: "100%", aspectRatio: 3 / 4, backgroundColor: colors.chip },
    play: { position: "absolute", right: 8, bottom: 8, width: 24, height: 24, borderRadius: 12, backgroundColor: "rgba(0,0,0,0.7)", alignItems: "center", justifyContent: "center" },
    tileTitle: { marginTop: 8, paddingHorizontal: 10, fontFamily: fonts.display, fontSize: 18, color: colors.ink },
    cardActions: { marginTop: 8, paddingHorizontal: 10, flexDirection: "row", justifyContent: "space-between" },
    cook: { color: colors.accent, fontWeight: "600", fontSize: 13 },
    headerLinks: { marginTop: 14, flexDirection: "row", flexWrap: "wrap", gap: 8 },
    groceryLink: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.chip, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
    groceryLinkText: { color: colors.ink, fontWeight: "700" },
    weekCard: { marginTop: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 22, padding: 16 },
    weekKicker: { color: colors.accent, fontSize: 11, fontWeight: "700", letterSpacing: 1.4, textTransform: "uppercase" },
    weekTitle: { marginTop: 6, fontFamily: fonts.display, fontSize: 28, color: colors.ink },
    weekBody: { marginTop: 6, color: colors.muted, fontSize: 14, lineHeight: 20 },
    unsave: { color: colors.muted, fontWeight: "600", fontSize: 13 },
  });
}
