import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { api, mediaUrl } from "../../src/api";
import { colors, fonts } from "../../src/theme";
import { Button } from "../../src/ui";

type Share = { type: "recipe" | "post"; id: string; title: string; image: string; href: string; minutes: number; author: string };
type Message = { id: string; body: string; mine: boolean; share: Share | null };
type Thread = { displayName: string; username: string; messages: Message[] };

export default function ThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [thread, setThread] = useState<Thread | null>(null);
  const [body, setBody] = useState("");

  async function load() {
    const data = await api<{ thread: Thread }>(`/api/mobile/messages/${id}`);
    setThread(data.thread);
  }

  useEffect(() => {
    load().catch(() => undefined);
  }, [id]);

  async function send() {
    if (!thread || !body.trim()) return;
    await api("/api/mobile/messages", { method: "POST", body: JSON.stringify({ usernames: [thread.username], body }) });
    setBody("");
    await load();
  }

  function openShare(share: Share) {
    if (share.href.startsWith("/recipes/")) router.push(`/recipe/${share.href.slice("/recipes/".length)}`);
  }

  return (
    <View style={styles.page}>
      <Pressable onPress={() => router.back()}><Text style={styles.back}>Messages</Text></Pressable>
      <Text style={styles.title}>{thread?.displayName ?? "Conversation"}</Text>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 8, paddingBottom: 16 }}>
        {thread?.messages.map((message) => (
          <View key={message.id} style={[styles.bubble, message.mine ? styles.mine : styles.theirs]}>
            {message.body ? <Text style={message.mine ? styles.mineText : styles.text}>{message.body}</Text> : null}
            {message.share ? (
              <Pressable style={styles.card} onPress={() => openShare(message.share!)}>
                {message.share.image ? <Image source={{ uri: mediaUrl(message.share.image) }} style={styles.thumb} /> : null}
                <View style={{ flex: 1, padding: 8 }}>
                  <Text style={styles.cardTitle} numberOfLines={2}>{message.share.title}</Text>
                  <Text style={styles.cardMeta}>{message.share.author}</Text>
                </View>
              </Pressable>
            ) : null}
          </View>
        ))}
      </ScrollView>
      <TextInput style={styles.input} placeholder="Write a message" placeholderTextColor={colors.muted} value={body} onChangeText={setBody} />
      <Button label="Send" onPress={() => void send()} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper, padding: 16, paddingTop: 64, gap: 10 },
  back: { color: colors.accent, fontWeight: "600" },
  title: { fontFamily: fonts.display, fontSize: 32, color: colors.ink },
  bubble: { maxWidth: "82%", padding: 12 },
  mine: { alignSelf: "flex-end", backgroundColor: colors.ink },
  theirs: { alignSelf: "flex-start", backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  text: { color: colors.ink },
  mineText: { color: colors.white },
  card: { marginTop: 8, flexDirection: "row", backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  thumb: { width: 64, height: 64, backgroundColor: colors.chip },
  cardTitle: { fontFamily: fonts.display, fontSize: 16, color: colors.ink },
  cardMeta: { marginTop: 2, color: colors.muted, fontSize: 12 },
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, padding: 12, color: colors.ink },
});
