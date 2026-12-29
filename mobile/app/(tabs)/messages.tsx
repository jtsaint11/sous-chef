import { useFocusEffect, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { MessageCircle, Search, SquarePen } from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { api } from "../../src/api";
import { useSession } from "../../src/session";
import { useTheme, fonts } from "../../src/theme";
import { useScreenTop } from "../../src/back-button";
import { Avatar, Button } from "../../src/ui";
import { ENABLE_MESSAGES } from "../../src/flags";

type Thread = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  snippet: string;
  unread: boolean;
  lastMine?: boolean;
  createdAt?: string;
};
type Person = { username: string; displayName: string; avatarUrl: string; bio: string };
type Cook = { username: string; display_name: string; avatar_url: string; bio?: string };

function stamp(iso?: string) {
  if (!iso) return "";
  const date = new Date(iso);
  const diff = Date.now() - date.getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function MessagesScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  const { user } = useSession();
  const top = useScreenTop();
  if (!ENABLE_MESSAGES) {
    router.replace("/");
    return null;
  }
  const [threads, setThreads] = useState<Thread[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [source, setSource] = useState<"following" | "suggested">("suggested");
  const [cooks, setCooks] = useState<Cook[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [picker, setPicker] = useState(false);
  const [pickerQuery, setPickerQuery] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [inbox, roster] = await Promise.all([
        api<{ threads: Thread[] }>("/api/mobile/messages"),
        api<{ people: Person[]; source: "following" | "suggested"; cooks: Cook[] }>("/api/mobile/messages/people"),
      ]);
      setThreads(inbox.threads);
      setPeople(roster.people);
      setSource(roster.source);
      setCooks(roster.cooks);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in to read messages.");
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const unread = threads.filter((thread) => thread.unread).length;
  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return threads.filter((thread) => {
      if (filter === "unread" && !thread.unread) return false;
      return `${thread.displayName} ${thread.username} ${thread.snippet}`.toLowerCase().includes(needle.replace(/^@/, ""));
    });
  }, [threads, query, filter]);
  const pickerCooks = cooks.filter((cook) => `${cook.display_name} ${cook.username} ${cook.bio ?? ""}`.toLowerCase().includes(pickerQuery.trim().toLowerCase().replace(/^@/, "")));

  async function openPerson(username: string) {
    void Haptics.selectionAsync();
    setPicker(false);
    const data = await api<{ conversationId: string | null }>(`/api/mobile/messages/with/${username}`);
    router.push(data.conversationId ? `/messages/${data.conversationId}` : `/messages/new?to=${username}`);
  }

  if (!user) {
    return (
      <View style={[styles.page, { paddingTop: top, paddingHorizontal: 16 }]}>
        <Text style={styles.title}>Messages</Text>
        <Button label="Sign in" onPress={() => router.push("/sign-in")} />
      </View>
    );
  }

  return (
    <View style={[styles.page, { paddingTop: top }]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Messages</Text>
          {unread ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unread}</Text>
            </View>
          ) : null}
        </View>
        <Pressable
          accessibilityLabel="New message"
          onPress={() => {
            void Haptics.selectionAsync();
            setPicker(true);
          }}
          style={styles.compose}
        >
          <SquarePen size={18} color="#FFFFFF" strokeWidth={1.8} />
        </Pressable>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {threads.length ? (
        <>
          <View style={styles.search}>
            <Search size={16} color={colors.muted} strokeWidth={1.8} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search people or messages"
              placeholderTextColor={colors.muted}
              value={query}
              onChangeText={setQuery}
            />
          </View>
          <View style={styles.pills}>
            <Pressable onPress={() => setFilter("all")} style={[styles.pill, filter === "all" && styles.pillOn]}>
              <Text style={[styles.pillText, filter === "all" && styles.pillTextOn]}>All</Text>
            </Pressable>
            <Pressable onPress={() => setFilter("unread")} style={[styles.pill, filter === "unread" && styles.pillOn]}>
              <Text style={[styles.pillText, filter === "unread" && styles.pillTextOn]}>Unread</Text>
            </Pressable>
          </View>
        </>
      ) : null}
      <ScrollView contentContainerStyle={styles.content}>
        {threads.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <MessageCircle size={26} color={colors.accent} strokeWidth={1.8} />
            </View>
            <Text style={styles.emptyTitle}>No conversations yet</Text>
            <Text style={styles.emptyCopy}>Write to a cook about a recipe, a plate, or what you are making tonight.</Text>
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                setPicker(true);
              }}
              style={styles.cta}
            >
              <Text style={styles.ctaText}>New Message</Text>
            </Pressable>
            {people.length ? (
              <View style={styles.start}>
                <Text style={styles.kicker}>{source === "following" ? "Start a conversation" : "Cooks you can write to"}</Text>
                {people.map((person) => (
                  <Pressable
                    key={person.username}
                    onPress={() => void openPerson(person.username)}
                    style={({ pressed }) => [styles.person, pressed && styles.pressed]}
                  >
                    <Avatar name={person.displayName} uri={person.avatarUrl} size={48} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name}>{person.displayName}</Text>
                      <Text style={styles.handle}>@{person.username}</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        ) : (
          shown.map((thread) => (
            <Pressable
              key={thread.id}
              onPress={() => {
                void Haptics.selectionAsync();
                router.push(`/messages/${thread.id}`);
              }}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <Avatar name={thread.displayName} uri={thread.avatarUrl} size={52} />
              <View style={styles.rowBody}>
                <View style={styles.rowTop}>
                  <Text style={styles.name} numberOfLines={1}>{thread.displayName}</Text>
                  <Text style={styles.time}>{stamp(thread.createdAt)}</Text>
                </View>
                <Text style={styles.handle}>@{thread.username}</Text>
                <View style={styles.previewRow}>
                  <Text style={[styles.snippet, thread.unread && styles.unread]} numberOfLines={2}>
                    {thread.lastMine ? "You: " : ""}
                    {thread.snippet || "Shared a recipe"}
                  </Text>
                  {thread.unread ? <View style={styles.dot} /> : null}
                </View>
              </View>
            </Pressable>
          ))
        )}
        {threads.length > 0 && shown.length === 0 ? <Text style={styles.emptyCopy}>No conversations match that search.</Text> : null}
      </ScrollView>

      <Modal visible={picker} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setPicker(false)}>
        <View style={[styles.sheet, { paddingTop: 18 }]}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>New message</Text>
            <Pressable onPress={() => setPicker(false)}>
              <Text style={styles.close}>Close</Text>
            </Pressable>
          </View>
          <View style={styles.search}>
            <Search size={16} color={colors.muted} strokeWidth={1.8} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search cooks"
              placeholderTextColor={colors.muted}
              value={pickerQuery}
              onChangeText={setPickerQuery}
            />
          </View>
          <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
            {pickerCooks.map((cook) => (
              <Pressable key={cook.username} onPress={() => void openPerson(cook.username)} style={({ pressed }) => [styles.person, pressed && styles.pressed]}>
                <Avatar name={cook.display_name} uri={cook.avatar_url} size={44} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{cook.display_name}</Text>
                  <Text style={styles.handle}>@{cook.username}</Text>
                  {cook.bio ? <Text style={styles.bio} numberOfLines={1}>{cook.bio}</Text> : null}
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.paper },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 8 },
    titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink },
    badge: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
    badgeText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
    compose: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
    error: { color: colors.accent, paddingHorizontal: 16 },
    search: { marginHorizontal: 16, marginTop: 8, flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 12, minHeight: 42 },
    searchInput: { flex: 1, color: colors.ink, paddingVertical: 8 },
    pills: { flexDirection: "row", gap: 8, paddingHorizontal: 16, paddingTop: 10 },
    pill: { borderRadius: 999, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 6 },
    pillOn: { backgroundColor: colors.ink, borderColor: colors.ink },
    pillText: { color: colors.ink, fontWeight: "700", fontSize: 13 },
    pillTextOn: { color: colors.paper },
    content: { paddingHorizontal: 16, paddingBottom: 28, paddingTop: 6 },
    row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
    rowBody: { flex: 1, borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 12 },
    rowTop: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 },
    name: { flex: 1, fontWeight: "700", color: colors.ink, fontSize: 16 },
    time: { color: colors.muted, fontSize: 12 },
    handle: { color: colors.muted, fontSize: 12, marginTop: 1 },
    previewRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 3 },
    snippet: { flex: 1, color: colors.muted, lineHeight: 18 },
    unread: { color: colors.ink, fontWeight: "700" },
    dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
    pressed: { opacity: 0.7 },
    empty: { alignItems: "center", paddingTop: 28 },
    emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
    emptyTitle: { marginTop: 14, fontFamily: fonts.display, fontSize: 30, color: colors.ink },
    emptyCopy: { marginTop: 8, color: colors.muted, textAlign: "center", lineHeight: 20, paddingHorizontal: 12 },
    cta: { marginTop: 16, backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 10 },
    ctaText: { color: "#FFFFFF", fontWeight: "700" },
    start: { alignSelf: "stretch", marginTop: 28 },
    kicker: { color: colors.muted, fontSize: 11, fontWeight: "700", letterSpacing: 1.2, textTransform: "uppercase", marginBottom: 6 },
    person: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
    bio: { color: colors.muted, fontSize: 12, marginTop: 2 },
    sheet: { flex: 1, backgroundColor: colors.paper, paddingHorizontal: 16 },
    sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
    sheetTitle: { fontFamily: fonts.display, fontSize: 28, color: colors.ink },
    close: { color: colors.muted, fontWeight: "700" },
  });
}
