import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { api } from "../../src/api";
import { colors, fonts } from "../../src/theme";
import { Button } from "../../src/ui";

type Message = { id: string; body: string; mine: boolean; share: { title: string; href: string } | null };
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

  return (
    <View style={styles.page}>
      <Pressable onPress={() => router.back()}><Text style={styles.back}>Messages</Text></Pressable>
      <Text style={styles.title}>{thread?.displayName ?? "Conversation"}</Text>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 8, paddingBottom: 16 }}>
        {thread?.messages.map((message) => (
          <View key={message.id} style={[styles.bubble, message.mine ? styles.mine : styles.theirs]}>
            {message.body ? <Text style={message.mine ? styles.mineText : styles.text}>{message.body}</Text> : null}
            {message.share ? <Text style={message.mine ? styles.mineText : styles.text}>{message.share.title}</Text> : null}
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
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, padding: 12, color: colors.ink },
});
