import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { api } from "../../src/api";
import { BackButton, useScreenTop } from "../../src/back-button";
import { RecipeThumb } from "../../src/thumb";
import { useTheme, fonts } from "../../src/theme";

type Saved = {
  kind: "recipe" | "post";
  id: string;
  title: string;
  image: string;
  video?: boolean;
  href: string;
  note: string;
  username: string;
  minutes?: number;
};

export default function CollectionScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [saved, setSaved] = useState<Saved[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const top = useScreenTop();

  useEffect(() => {
    api<{ saved: Saved[] }>(`/api/mobile/cookbook?collection=${id}`).then((data) => {
      setSaved(data.saved);
      setNotes(Object.fromEntries(data.saved.map((item) => [`${item.kind}-${item.id}`, item.note || ""])));
    }).catch(() => undefined);
  }, [id]);

  async function saveNote(item: Saved) {
    await api("/api/mobile/cookbook", {
      method: "POST",
      body: JSON.stringify({ type: "saveNote", collectionId: id, targetType: item.kind, targetId: item.id, note: notes[`${item.kind}-${item.id}`] ?? "" }),
    });
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      <BackButton label="Cookbook" />
      <Text style={styles.title}>Collection</Text>
      <Text style={styles.meta}>{saved.length} saved</Text>
      <View style={styles.grid}>
        {saved.map((item) => (
          <View key={`${item.kind}-${item.id}`} style={styles.card}>
            <Pressable onPress={() => router.push(item.href.startsWith("/recipes/") ? `/recipe/${item.href.slice(9)}` : `/user/${item.username}`)}>
              <RecipeThumb uri={item.image} video={Boolean(item.video)} style={styles.image} />
              <Text style={styles.name}>{item.title}</Text>
              <Text style={styles.metaInline}>@{item.username}{item.minutes ? ` · ${item.minutes} min` : ""}</Text>
            </Pressable>
            <TextInput
              style={styles.note}
              placeholder="Private note"
              placeholderTextColor={colors.muted}
              value={notes[`${item.kind}-${item.id}`] ?? ""}
              onChangeText={(value) => setNotes((current) => ({ ...current, [`${item.kind}-${item.id}`]: value }))}
              onEndEditing={() => void saveNote(item)}
            />
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.paper },
    content: { padding: 16, paddingBottom: 40, gap: 8 },
    title: { fontFamily: fonts.display, fontSize: 36, color: colors.ink, marginTop: 8 },
    meta: { color: colors.muted },
    grid: { marginTop: 8, gap: 12 },
    card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 18, overflow: "hidden", paddingBottom: 12 },
    image: { width: "100%", aspectRatio: 4 / 5, backgroundColor: colors.chip },
    name: { fontFamily: fonts.display, fontSize: 22, marginTop: 10, paddingHorizontal: 12, color: colors.ink },
    metaInline: { color: colors.muted, marginTop: 2, paddingHorizontal: 12, fontSize: 12 },
    note: { marginTop: 8, marginHorizontal: 12, backgroundColor: colors.chip, borderRadius: 12, padding: 10, color: colors.ink },
  });
}
