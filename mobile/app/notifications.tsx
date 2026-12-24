import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { api } from "../src/api";
import { BackButton, useScreenTop } from "../src/back-button";
import { setUnreadCount } from "../src/notifications";
import { useTheme, fonts } from "../src/theme";
import { RecipeThumb } from "../src/thumb";
import { Avatar } from "../src/ui";

type Note = {
  id: string;
  kind: string;
  href: string;
  mobileHref: string;
  message: string;
  createdAt: string;
  read: boolean;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  image: string | null;
};

function ago(iso: string) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 14) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function NotificationsScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  const top = useScreenTop();
  const [items, setItems] = useState<Note[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api<{ items: Note[]; unreadCount: number }>("/api/mobile/notifications");
      setItems(data.items);
      setError("");
      if (data.unreadCount > 0) {
        await api("/api/mobile/notifications", { method: "POST", body: JSON.stringify({ type: "markRead" }) });
        setUnreadCount(0);
        setItems((current) => current.map((item) => ({ ...item, read: true })));
      } else {
        setUnreadCount(0);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load notifications.");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      <BackButton />
      <Text style={styles.title}>Notifications</Text>
      <Text style={styles.lead}>Likes, comments, follows, and recipes people send you.</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {items.length === 0 && !error ? <Text style={styles.empty}>Nothing yet. Cook something worth a ping.</Text> : null}
      {items.map((item) => (
        <Pressable
          key={item.id}
          style={[styles.row, !item.read && styles.unread]}
          onPress={() => router.push(item.mobileHref as never)}
        >
          <Avatar name={item.displayName || item.username || "Cook"} uri={item.avatarUrl ?? ""} size={44} />
          <View style={styles.copy}>
            <Text style={styles.message}>{item.message}</Text>
            <Text style={styles.time}>{ago(item.createdAt)}</Text>
          </View>
          {item.image ? <RecipeThumb uri={item.image} style={styles.thumb} /> : null}
        </Pressable>
      ))}
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 48 },
  title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink },
  lead: { marginTop: 6, marginBottom: 18, color: colors.muted, fontSize: 15 },
  empty: { marginTop: 12, color: colors.muted },
  error: { color: colors.accent, marginBottom: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  unread: { backgroundColor: colors.chip, marginHorizontal: -8, paddingHorizontal: 8 },
  copy: { flex: 1 },
  message: { color: colors.ink, fontSize: 16, lineHeight: 22 },
  time: { marginTop: 4, color: colors.muted, fontSize: 13 },
  thumb: { width: 52, height: 52, backgroundColor: colors.chip },
  });
}
