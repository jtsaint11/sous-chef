import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { api, mediaUrl } from "../../src/api";
import { useTheme, fonts } from "../../src/theme";
import { useScreenTop } from "../../src/back-button";
import { Button } from "../../src/ui";
import { Image } from "expo-image";

type Collection = { id: string; name: string; count: number; covers: string[] };
type Saved = { kind: string; id: string; title: string; image: string; href: string; note: string; username: string };
type OwnRecipe = { id: string; slug: string; title: string; image: string; video: boolean };

export default function CookbookScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [mine, setMine] = useState<OwnRecipe[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const top = useScreenTop();

  const load = useCallback(async () => {
    try {
      const data = await api<{ collections: Collection[]; saved: Saved[]; mine: { recipes: OwnRecipe[] } }>("/api/mobile/cookbook");
      setCollections(data.collections);
      setSaved(data.saved);
      setMine(data.mine?.recipes ?? []);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in to open the cookbook.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create() {
    await api("/api/mobile/cookbook", { method: "POST", body: JSON.stringify({ name }) });
    setName("");
    await load();
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      <Text style={styles.title}>Cookbook</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.row}>
        <TextInput style={styles.input} placeholder="New collection" placeholderTextColor={colors.muted} value={name} onChangeText={setName} />
        <Button label="Add" onPress={() => void create()} />
      </View>
      <Pressable style={styles.collection} onPress={() => router.push("/cookbook/mine")}>
        <Text style={styles.collectionName}>My Recipes</Text>
        <Text style={styles.meta}>{mine.length} {mine.length === 1 ? "recipe" : "recipes"}</Text>
      </Pressable>
      {collections.map((collection) => (
        <Pressable key={collection.id} style={styles.collection} onPress={() => router.push(`/cookbook/${collection.id}`)}>
          <Text style={styles.collectionName}>{collection.name}</Text>
          <Text style={styles.meta}>{collection.count} saved</Text>
        </Pressable>
      ))}
      <Text style={styles.section}>Saved</Text>
      <View style={styles.grid}>
        {saved.map((item) => (
          <Pressable key={`${item.kind}-${item.id}`} style={styles.tile} onPress={() => router.push(item.href.startsWith("/recipes/") ? `/recipe/${item.href.slice(9)}` : `/user/${item.username}`)}>
            <Image source={{ uri: mediaUrl(item.image) }} style={styles.image} contentFit="cover" />
            <Text numberOfLines={2} style={styles.tileTitle}>{item.title}</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 40 },
  title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink },
  error: { color: colors.accent, marginTop: 8 },
  row: { flexDirection: "row", gap: 8, marginTop: 16, alignItems: "center" },
  input: { flex: 1, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, padding: 12, color: colors.ink },
  collection: { borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 14 },
  collectionName: { fontFamily: fonts.display, fontSize: 24, color: colors.ink },
  meta: { color: colors.muted, marginTop: 2 },
  section: { marginTop: 24, fontFamily: fonts.display, fontSize: 28, color: colors.ink },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  tile: { width: "48%" },
  image: { width: "100%", aspectRatio: 1, backgroundColor: colors.chip },
  tileTitle: { marginTop: 6, color: colors.ink },
  });
}
