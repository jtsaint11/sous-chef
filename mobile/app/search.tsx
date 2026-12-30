import { useRouter } from "expo-router";
import { Play, Search } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { api } from "../src/api";
import { BackButton, useScreenTop } from "../src/back-button";
import { useTheme, fonts } from "../src/theme";
import { RecipeThumb } from "../src/thumb";
import { Avatar, Button } from "../src/ui";

type Person = {
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  following: boolean;
  isSelf?: boolean;
  recipeCount: number;
  followerCount: number;
};
type RecipeHit = {
  kind: "recipe" | "post";
  id: string;
  slug: string | null;
  title: string;
  image: string;
  video: boolean;
  author: string;
  username: string;
  minutes: number;
  tags: string[];
  notes?: string;
};
type Vibe = { id: string; label: string };
type Result = {
  recipes: RecipeHit[];
  people: Person[];
  suggestions: string[];
  suggestedPeople: Person[];
  discover?: RecipeHit[];
  vibes?: Vibe[];
};

const FALLBACK_VIBES: Vibe[] = [
  { id: "curated", label: "Curated" },
  { id: "trending", label: "Trending" },
  { id: "quick", label: "Quick" },
  { id: "pasta", label: "Pasta" },
  { id: "protein", label: "High Protein" },
  { id: "comfort", label: "Comfort" },
  { id: "citrus", label: "Citrus" },
  { id: "baking", label: "Baking" },
];

export default function SearchScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  const top = useScreenTop();
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<"all" | "recipes" | "people">("all");
  const [vibe, setVibe] = useState("curated");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const searching = query.trim().length > 0;

  useEffect(() => {
    const handle = setTimeout(() => {
      api<Result>(`/api/mobile/search?q=${encodeURIComponent(query)}&scope=${scope}&vibe=${encodeURIComponent(vibe)}`)
        .then((data) => {
          setResult(data);
          setError("");
        })
        .catch((err) => setError(err instanceof Error ? err.message : "Search failed."));
    }, 180);
    return () => clearTimeout(handle);
  }, [query, scope, vibe]);

  async function follow(person: Person) {
    await api("/api/mobile/follow", { method: "POST", body: JSON.stringify({ username: person.username, on: !person.following }) });
    setResult((current) => {
      if (!current) return current;
      const mark = (item: Person) => (item.username === person.username ? { ...item, following: !person.following } : item);
      return { ...current, people: current.people.map(mark), suggestedPeople: current.suggestedPeople.map(mark) };
    });
  }

  function openHit(recipe: RecipeHit) {
    if (recipe.kind === "post") router.push(`/post/${recipe.id}`);
    else if (recipe.slug) router.push(`/recipe/${recipe.slug}`);
    else if (recipe.username) router.push(`/user/${recipe.username}`);
  }

  const people = searching ? result?.people ?? [] : result?.suggestedPeople ?? [];
  const recipes = searching ? result?.recipes ?? [] : [];
  const discover = result?.discover ?? [];
  const vibes = result?.vibes?.length ? result.vibes : FALLBACK_VIBES;
  const tiles = discover;

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      <BackButton />
      <Text style={styles.title}>Search</Text>
      <Text style={styles.kicker}>Find a plate, a cook, or tonight&apos;s craving.</Text>
      <View style={styles.searchRow}>
        <Search size={18} color={colors.muted} />
        <TextInput
          style={styles.input}
          placeholder="Recipes, ingredients, cooks"
          placeholderTextColor={colors.muted}
          value={query}
          onChangeText={setQuery}
        />
        {query ? (
          <Pressable onPress={() => setQuery("")}>
            <Text style={styles.clear}>Clear</Text>
          </Pressable>
        ) : null}
      </View>

      {!searching ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
          {vibes.map((item) => (
            <Pressable key={item.id} onPress={() => setVibe(item.id)} style={[styles.pill, vibe === item.id && styles.pillOn]}>
              <Text style={[styles.pillText, vibe === item.id && styles.pillTextOn]}>{item.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <View style={styles.scopeRow}>
          {(["all", "recipes", "people"] as const).map((item) => (
            <Pressable key={item} onPress={() => setScope(item)} style={[styles.pill, scope === item && styles.pillOn]}>
              <Text style={[styles.pillText, scope === item && styles.pillTextOn]}>{item === "people" ? "Cooks" : item}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {!searching ? (
        <>
          <View style={styles.suggestRow}>
            {(result?.suggestions ?? []).map((item) => (
              <Pressable key={item} onPress={() => setQuery(item)} style={styles.suggest}>
                <Text style={styles.suggestText}>{item}</Text>
              </Pressable>
            ))}
          </View>
          {people.length ? (
            <View>
              <Text style={styles.sectionLabel}>Suggested cooks</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cooks}>
                {people.map((person) => (
                  <View key={person.username} style={styles.cookCard}>
                    <Pressable onPress={() => router.push(`/user/${person.username}`)}>
                      <Avatar name={person.displayName} uri={person.avatarUrl} />
                      <Text numberOfLines={1} style={styles.cookName}>{person.displayName}</Text>
                      <Text numberOfLines={1} style={styles.meta}>@{person.username}</Text>
                    </Pressable>
                    {person.isSelf ? null : (
                      <Button label={person.following ? "Following" : "Follow"} tone="ghost" onPress={() => void follow(person)} />
                    )}
                  </View>
                ))}
              </ScrollView>
            </View>
          ) : null}
          <View style={styles.discoverHead}>
            <Text style={styles.section}>Discover</Text>
            <Text style={styles.meta}>{tiles.length} plates</Text>
          </View>
          {tiles.length ? (
            <View style={styles.grid}>
              {tiles.map((item) => (
                <Pressable key={`${item.kind}-${item.id}`} style={styles.tile} onPress={() => openHit(item)} accessibilityLabel={item.title}>
                  <RecipeThumb uri={item.image} video={item.video} style={styles.tileImage} />
                  {item.video ? (
                    <View style={styles.play}>
                      <Play size={12} color="#fff" fill="#fff" />
                    </View>
                  ) : null}
                </Pressable>
              ))}
            </View>
          ) : (
            <Text style={styles.meta}>Nothing in this craving yet. Try another vibe.</Text>
          )}
        </>
      ) : null}

      {searching && scope !== "people"
        ? recipes.map((recipe) => (
            <Pressable key={`${recipe.kind}-${recipe.id}`} style={styles.recipe} onPress={() => openHit(recipe)}>
              <RecipeThumb uri={recipe.image} video={recipe.video} style={styles.thumb} />
              <View style={{ flex: 1 }}>
                <Text style={styles.recipeTitle}>{recipe.title}</Text>
                <Text style={styles.meta}>
                  {recipe.kind === "post" ? `Cooked by ${recipe.author}` : recipe.author}
                  {recipe.minutes ? ` · ${recipe.minutes} min` : ""}
                  {recipe.tags.length ? ` · ${recipe.tags.join(" · ")}` : ""}
                </Text>
              </View>
            </Pressable>
          ))
        : null}
      {searching && scope !== "recipes"
        ? people.map((person) => (
            <View key={person.username} style={styles.person}>
              <Pressable style={styles.personMain} onPress={() => router.push(`/user/${person.username}`)}>
                <Avatar name={person.displayName} uri={person.avatarUrl} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.recipeTitle}>{person.displayName}</Text>
                  <Text style={styles.meta}>@{person.username}</Text>
                </View>
              </Pressable>
              {person.isSelf ? null : (
                <Button label={person.following ? "Following" : "Follow"} tone="ghost" onPress={() => void follow(person)} />
              )}
            </View>
          ))
        : null}
      {searching && result && recipes.length === 0 && people.length === 0 ? <Text style={styles.meta}>Nothing matches that search yet.</Text> : null}
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.paper },
    content: { padding: 16, paddingBottom: 48, gap: 12 },
    title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink },
    kicker: { fontFamily: fonts.displayItalic, fontSize: 16, color: colors.muted, marginTop: -4 },
    searchRow: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.chip, borderRadius: 14, paddingHorizontal: 12 },
    input: { flex: 1, paddingVertical: 12, color: colors.ink },
    clear: { color: colors.accent, fontWeight: "600" },
    pills: { gap: 8 },
    scopeRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    pill: { backgroundColor: colors.chip, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
    pillOn: { backgroundColor: colors.button },
    pillText: { color: colors.ink, fontWeight: "600", textTransform: "capitalize" },
    pillTextOn: { color: colors.buttonText },
    suggestRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    suggest: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
    suggestText: { color: colors.ink, fontWeight: "600" },
    sectionLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 1.4, textTransform: "uppercase", color: colors.muted, marginBottom: 10 },
    cooks: { gap: 10 },
    cookCard: { width: 132, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 18, padding: 12, gap: 8 },
    cookName: { marginTop: 8, fontWeight: "600", color: colors.ink },
    discoverHead: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
    section: { fontFamily: fonts.display, fontSize: 28, color: colors.ink },
    grid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -1 },
    tile: { width: "33.33%", padding: 1 },
    tileImage: { width: "100%", aspectRatio: 3 / 4, backgroundColor: colors.chip },
    play: { position: "absolute", right: 8, bottom: 8, width: 22, height: 22, borderRadius: 11, backgroundColor: "rgba(0,0,0,0.7)", alignItems: "center", justifyContent: "center" },
    recipe: { flexDirection: "row", gap: 12, alignItems: "center" },
    thumb: { width: 72, height: 72, backgroundColor: colors.chip, borderRadius: 12 },
    recipeTitle: { fontWeight: "600", color: colors.ink },
    meta: { color: colors.muted, marginTop: 2 },
    person: { flexDirection: "row", alignItems: "center", gap: 8 },
    personMain: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
    error: { color: colors.accent },
  });
}
