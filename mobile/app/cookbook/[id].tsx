import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput } from "react-native";
import { Image } from "expo-image";
import { api, mediaUrl } from "../../src/api";
import { BackButton, useScreenTop } from "../../src/back-button";
import { useTheme, fonts } from "../../src/theme";

type Saved = { kind: "recipe" | "post"; id: string; title: string; image: string; href: string; note: string; username: string };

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
      {saved.map((item) => (
        <Pressable key={`${item.kind}-${item.id}`} style={styles.card} onPress={() => router.push(item.href.startsWith("/recipes/") ? `/recipe/${item.href.slice(9)}` : `/user/${item.username}`)}>
          <Image source={{ uri: mediaUrl(item.image) }} style={styles.image} contentFit="cover" />
          <Text style={styles.name}>{item.title}</Text>
          <TextInput
            style={styles.note}
            placeholder="Private note"
            placeholderTextColor={colors.muted}
            value={notes[`${item.kind}-${item.id}`] ?? ""}
            onChangeText={(value) => setNotes((current) => ({ ...current, [`${item.kind}-${item.id}`]: value }))}
            onEndEditing={() => void saveNote(item)}
          />
        </Pressable>
      ))}
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, gap: 14 },
  title: { fontFamily: fonts.display, fontSize: 36, color: colors.ink },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, padding: 10 },
  image: { width: "100%", aspectRatio: 4 / 5, backgroundColor: colors.chip },
  name: { fontFamily: fonts.display, fontSize: 22, marginTop: 8, color: colors.ink },
  note: { marginTop: 8, borderWidth: 1, borderColor: colors.line, padding: 10, color: colors.ink },
  });
}
