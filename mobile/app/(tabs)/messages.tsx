import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { api } from "../../src/api";
import { useTheme, fonts } from "../../src/theme";
import { useScreenTop } from "../../src/back-button";
import { Avatar } from "../../src/ui";

type Thread = { id: string; username: string; displayName: string; avatarUrl: string; snippet: string; unread: boolean };

export default function MessagesScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [error, setError] = useState("");
  const top = useScreenTop();

  const load = useCallback(async () => {
    try {
      const data = await api<{ threads: Thread[] }>("/api/mobile/messages");
      setThreads(data.threads);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in to read messages.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      <Text style={styles.title}>Messages</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {threads.map((thread) => (
        <Pressable key={thread.id} style={styles.row} onPress={() => router.push(`/messages/${thread.id}`)}>
          <Avatar name={thread.displayName} uri={thread.avatarUrl} size={44} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{thread.displayName}</Text>
            <Text style={styles.snippet} numberOfLines={1}>{thread.snippet}</Text>
          </View>
          {thread.unread ? <View style={styles.dot} /> : null}
        </Pressable>
      ))}
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16 },
  title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink, marginBottom: 12 },
  error: { color: colors.accent },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  name: { fontWeight: "600", color: colors.ink },
  snippet: { color: colors.muted, marginTop: 2 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
  });
}
