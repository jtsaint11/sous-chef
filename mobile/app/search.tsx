import { useRouter } from "expo-router";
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
type Result = {
  recipes: RecipeHit[];
  people: Person[];
  suggestions: string[];
  suggestedPeople: Person[];
};

export default function SearchScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  const top = useScreenTop();
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<"all" | "recipes" | "people">("all");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const handle = setTimeout(() => {
      api<Result>(`/api/mobile/search?q=${encodeURIComponent(query)}&scope=${scope}`)
        .then((data) => {
          setResult(data);
          setError("");
        })
        .catch((err) => setError(err instanceof Error ? err.message : "Search failed."));
    }, 220);
    return () => clearTimeout(handle);
  }, [query, scope]);

  async function follow(person: Person) {
    await api("/api/mobile/follow", { method: "POST", body: JSON.stringify({ username: person.username, on: !person.following }) });
    setResult((current) => {
      if (!current) return current;
      const mark = (item: Person) => (item.username === person.username ? { ...item, following: !person.following } : item);
      return { ...current, people: current.people.map(mark), suggestedPeople: current.suggestedPeople.map(mark) };
    });
  }

  const people = query ? result?.people ?? [] : result?.suggestedPeople ?? [];
  const recipes = query ? result?.recipes ?? [] : [];

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      <BackButton />
      <Text style={styles.title}>Search</Text>
      <View style={styles.searchRow}>
        <TextInput
          style={styles.input}
          placeholder="Recipes, ingredients, cooks"
          placeholderTextColor={colors.muted}
          value={query}
          onChangeText={setQuery}
          autoFocus
        />
        {query ? (
          <Pressable onPress={() => setQuery("")}>
            <Text style={styles.clear}>Clear</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.pills}>
        {(["all", "recipes", "people"] as const).map((item) => (
          <Pressable key={item} onPress={() => setScope(item)} style={[styles.pill, scope === item && styles.pillOn]}>
            <Text style={[styles.pillText, scope === item && styles.pillTextOn]}>{item}</Text>
          </Pressable>
        ))}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!query ? (
        <View style={styles.pills}>
          {(result?.suggestions ?? []).map((item) => (
            <Pressable key={item} onPress={() => setQuery(item)} style={styles.pill}>
              <Text style={styles.pillText}>{item}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {scope !== "people"
        ? recipes.map((recipe) => (
            <Pressable
              key={`${recipe.kind}-${recipe.id}`}
              style={styles.recipe}
              onPress={() => {
                if (recipe.slug) router.push(`/recipe/${recipe.slug}`);
                else if (recipe.username) router.push(`/user/${recipe.username}`);
              }}
            >
              <RecipeThumb uri={recipe.image} video={recipe.video} style={styles.thumb} />
              <View style={{ flex: 1 }}>
                <Text style={styles.recipeTitle}>{recipe.title}</Text>
                <Text style={styles.meta}>
                  {recipe.kind === "post" ? `Cooked by ${recipe.author}` : recipe.author}
                  {recipe.minutes ? ` · ${recipe.minutes} min` : ""}
                  {recipe.tags.length ? ` · ${recipe.tags.join(" · ")}` : ""}
                </Text>
                {recipe.kind === "post" && recipe.notes ? <Text style={styles.meta}>{recipe.notes}</Text> : null}
              </View>
            </Pressable>
          ))
        : null}
      {scope !== "recipes"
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
      {query && result && recipes.length === 0 && people.length === 0 ? <Text style={styles.meta}>Nothing matches that search yet.</Text> : null}
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 48, gap: 12 },
  title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink },
  searchRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  input: { flex: 1, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, padding: 12, color: colors.ink },
  clear: { color: colors.accent, fontWeight: "600" },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, paddingHorizontal: 12, paddingVertical: 6 },
  pillOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  pillText: { color: colors.ink, fontWeight: "600", textTransform: "capitalize" },
  pillTextOn: { color: colors.white },
  recipe: { flexDirection: "row", gap: 12, alignItems: "center" },
  thumb: { width: 72, height: 72, backgroundColor: colors.chip },
  recipeTitle: { fontWeight: "600", color: colors.ink },
  meta: { color: colors.muted, marginTop: 2 },
  person: { flexDirection: "row", alignItems: "center", gap: 8 },
  personMain: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  error: { color: colors.accent },
  });
}
