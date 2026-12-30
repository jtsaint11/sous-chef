import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { Send } from "lucide-react-native";
import { useMemo, useRef, useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, mediaUrl } from "./api";
import { BackButton, useScreenTop } from "./back-button";
import { useTheme, fonts } from "./theme";
import { Avatar } from "./ui";

type Share = { type: "recipe" | "post"; id: string; title: string; image: string; href: string; minutes: number; author: string };
type Message = { id: string; body: string; mine: boolean; createdAt: string; share: Share | null };
export type ThreadPerson = { displayName: string; username: string; avatarUrl: string; bio: string };

function dayLabel(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  const start = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const diff = Math.round((start(today) - start(date)) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

function clockTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export function ThreadView({
  person,
  conversationId,
  initial,
  onSent,
}: {
  person: ThreadPerson;
  conversationId: string;
  initial: Message[];
  onSent?: (conversationId: string) => void;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  const top = useScreenTop(8);
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState(initial);
  const [body, setBody] = useState("");
  const scroller = useRef<{ scrollToEnd: (opts?: { animated?: boolean }) => void } | null>(null);
  const rows = useMemo(() => {
    const out: Array<{ kind: "day"; key: string; label: string } | { kind: "message"; message: Message; tight: boolean; last: boolean }> = [];
    messages.forEach((message, index) => {
      const prev = messages[index - 1];
      const next = messages[index + 1];
      const day = dayLabel(message.createdAt);
      if (!prev || dayLabel(prev.createdAt) !== day) out.push({ kind: "day", key: `day-${message.id}`, label: day });
      out.push({
        kind: "message",
        message,
        tight: Boolean(prev && prev.mine === message.mine && dayLabel(prev.createdAt) === day),
        last: !next || next.mine !== message.mine || dayLabel(next.createdAt) !== day,
      });
    });
    return out;
  }, [messages]);

  async function send() {
    const text = body.trim();
    if (!text) return;
    setBody("");
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const optimistic: Message = { id: `tmp-${Date.now()}`, body: text, mine: true, createdAt: new Date().toISOString(), share: null };
    setMessages((current) => [...current, optimistic]);
    try {
      const result = await api<{ conversationId?: string }>("/api/mobile/messages", {
        method: "POST",
        body: JSON.stringify({ usernames: [person.username], body: text }),
      });
      if (result.conversationId) onSent?.(result.conversationId);
    } catch {
      setMessages((current) => current.filter((item) => item.id !== optimistic.id));
      setBody(text);
    }
  }

  function openShare(share: Share) {
    if (share.href.startsWith("/recipes/")) router.push(`/recipe/${share.href.slice("/recipes/".length)}`);
    else if (share.href.startsWith("/p/")) router.push(`/post/${share.href.slice(3)}`);
    else if (share.href.startsWith("/u/")) router.push(`/user/${share.href.slice(3)}`);
  }

  return (
    <KeyboardAvoidingView style={[styles.page, { paddingTop: top }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={styles.header}>
        <BackButton label="Messages" flush />
        <Pressable style={styles.who} onPress={() => router.push(`/user/${person.username}`)}>
          <Avatar name={person.displayName} uri={person.avatarUrl} size={36} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>{person.displayName}</Text>
            <Text style={styles.handle}>@{person.username}</Text>
          </View>
        </Pressable>
      </View>
      <ScrollView
        ref={scroller as never}
        style={{ flex: 1 }}
        contentContainerStyle={styles.thread}
        onContentSizeChange={() => {
          if (messages.length) scroller.current?.scrollToEnd({ animated: false });
        }}
      >
        <View style={styles.intro}>
          <Avatar name={person.displayName} uri={person.avatarUrl} size={84} />
          <Text style={styles.introName}>{person.displayName}</Text>
          <Text style={styles.handle}>@{person.username}</Text>
          {person.bio ? <Text style={styles.bio}>{person.bio}</Text> : null}
          <Pressable onPress={() => router.push(`/user/${person.username}`)} style={styles.profile}>
            <Text style={styles.profileText}>View Profile</Text>
          </Pressable>
        </View>
        {rows.map((row) =>
          row.kind === "day" ? (
            <Text key={row.key} style={styles.day}>{row.label}</Text>
          ) : (
            <View key={row.message.id} style={[styles.bubbleWrap, row.message.mine ? styles.mineWrap : styles.theirsWrap, { marginTop: row.tight ? 3 : 10 }]}>
              <View style={[styles.bubble, row.message.mine ? styles.mine : styles.theirs]}>
                {row.message.body ? <Text style={row.message.mine ? styles.mineText : styles.text}>{row.message.body}</Text> : null}
                {row.message.share ? (
                  <Pressable style={styles.card} onPress={() => openShare(row.message.share!)}>
                    {row.message.share.image ? <Image source={{ uri: mediaUrl(row.message.share.image) }} style={styles.thumb} /> : null}
                    <View style={{ flex: 1, padding: 8 }}>
                      <Text style={styles.cardTitle} numberOfLines={2}>{row.message.share.title}</Text>
                      <Text style={styles.cardMeta}>{row.message.share.author}</Text>
                    </View>
                  </Pressable>
                ) : null}
                {row.last ? <Text style={[styles.time, row.message.mine && styles.mineTime]}>{clockTime(row.message.createdAt)}</Text> : null}
              </View>
            </View>
          ),
        )}
      </ScrollView>
      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        <TextInput
          style={styles.input}
          placeholder="Message"
          placeholderTextColor={colors.muted}
          value={body}
          onChangeText={setBody}
          multiline
        />
        <Pressable
          accessibilityLabel="Send"
          disabled={!body.trim()}
          onPress={() => void send()}
          style={[styles.send, !body.trim() && styles.sendOff]}
        >
          <Send size={18} color="#FFFFFF" strokeWidth={1.8} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.paper },
    header: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
    who: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
    name: { fontWeight: "700", color: colors.ink },
    handle: { color: colors.muted, fontSize: 12 },
    thread: { paddingHorizontal: 16, paddingBottom: 16 },
    intro: { alignItems: "center", paddingVertical: 22 },
    introName: { marginTop: 10, fontFamily: fonts.display, fontSize: 30, color: colors.ink },
    bio: { marginTop: 8, textAlign: "center", fontFamily: fonts.displayItalic, fontSize: 16, color: colors.ink, lineHeight: 22, paddingHorizontal: 12 },
    profile: { marginTop: 12, borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
    profileText: { color: colors.ink, fontWeight: "700", fontSize: 13 },
    day: { textAlign: "center", color: colors.muted, fontSize: 11, fontWeight: "700", letterSpacing: 1.1, textTransform: "uppercase", marginVertical: 10 },
    bubbleWrap: { maxWidth: "82%" },
    mineWrap: { alignSelf: "flex-end" },
    theirsWrap: { alignSelf: "flex-start" },
    bubble: { borderRadius: 18, paddingHorizontal: 12, paddingVertical: 9 },
    mine: { backgroundColor: colors.accent, borderBottomRightRadius: 6 },
    theirs: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderBottomLeftRadius: 6 },
    text: { color: colors.ink, lineHeight: 20 },
    mineText: { color: "#FFFFFF", lineHeight: 20 },
    time: { marginTop: 4, color: colors.muted, fontSize: 10 },
    mineTime: { color: "rgba(255,255,255,0.75)" },
    card: { marginTop: 8, flexDirection: "row", overflow: "hidden", borderRadius: 12, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line },
    thumb: { width: 64, height: 64, backgroundColor: colors.chip },
    cardTitle: { fontFamily: fonts.display, fontSize: 16, color: colors.ink },
    cardMeta: { marginTop: 2, color: colors.muted, fontSize: 12 },
    composer: { flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 12, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.paper },
    input: { flex: 1, maxHeight: 120, minHeight: 42, borderRadius: 21, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 14, paddingVertical: 10, color: colors.ink },
    send: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
    sendOff: { opacity: 0.4 },
  });
}
