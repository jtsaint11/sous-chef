import * as Haptics from "expo-haptics";
import { Send } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { api } from "./api";
import { useTheme, fonts } from "./theme";
import { Avatar, Button } from "./ui";
import { ENABLE_MESSAGES } from "./flags";

type Cook = { username: string; display_name: string; hue: number; avatar_url?: string };
type Thread = { username: string; displayName: string; avatarUrl: string };

export function SendButton({
  targetType,
  targetId,
}: {
  targetType: "recipe" | "post";
  targetId: string;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [open, setOpen] = useState(false);
  if (!ENABLE_MESSAGES) return null;
  return (
    <>
      <Pressable
        accessibilityLabel="Send"
        onPress={() => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setOpen(true);
        }}
        style={styles.icon}
      >
        <Send size={22} color={colors.ink} strokeWidth={1.6} />
      </Pressable>
      <SendSheet open={open} targetType={targetType} targetId={targetId} onClose={() => setOpen(false)} />
    </>
  );
}

function SendSheet({
  open,
  targetType,
  targetId,
  onClose,
}: {
  open: boolean;
  targetType: "recipe" | "post";
  targetId: string;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [cooks, setCooks] = useState<Cook[]>([]);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setSent(false);
    setError("");
    Promise.all([
      api<{ cooks: Cook[] }>("/api/mobile/cooks"),
      api<{ threads: Thread[] }>("/api/mobile/messages"),
    ])
      .then(([cookData, threadData]) => {
        setCooks(cookData.cooks);
        setThreads(threadData.threads);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load cooks."));
  }, [open]);

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const recent = threads
      .filter((thread) => !needle || `${thread.displayName} ${thread.username}`.toLowerCase().includes(needle))
      .map((thread) => ({ username: thread.username, displayName: thread.displayName, avatarUrl: thread.avatarUrl }));
    const seen = new Set(recent.map((thread) => thread.username));
    const rest = cooks
      .filter((cook) => !seen.has(cook.username))
      .filter((cook) => !needle || `${cook.display_name} ${cook.username}`.toLowerCase().includes(needle))
      .map((cook) => ({ username: cook.username, displayName: cook.display_name, avatarUrl: cook.avatar_url ?? "" }));
    return [...recent, ...rest];
  }, [cooks, query, threads]);

  function toggle(username: string) {
    setPicked((list) => (list.includes(username) ? list.filter((name) => name !== username) : [...list, username]));
  }

  async function send() {
    if (!picked.length || sent) return;
    setError("");
    try {
      await api("/api/mobile/messages", {
        method: "POST",
        body: JSON.stringify({ usernames: picked, body: note, shareType: targetType, shareId: targetId }),
      });
      setSent(true);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTimeout(onClose, 600);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send that.");
    }
  }

  return (
    <Modal visible={open} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <Text style={styles.title}>Send to</Text>
          <TextInput
            style={styles.input}
            placeholder="Search cooks"
            placeholderTextColor={colors.muted}
            value={query}
            onChangeText={setQuery}
          />
          <ScrollView style={styles.list}>
            {shown.map((cook) => {
              const on = picked.includes(cook.username);
              return (
                <Pressable key={cook.username} style={styles.row} onPress={() => toggle(cook.username)}>
                  <Avatar name={cook.displayName} uri={cook.avatarUrl} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>{cook.displayName}</Text>
                    <Text style={styles.handle}>@{cook.username}</Text>
                  </View>
                  <View style={[styles.check, on && styles.checkOn]} />
                </Pressable>
              );
            })}
          </ScrollView>
          <TextInput
            style={[styles.input, styles.note]}
            placeholder="Add a note"
            placeholderTextColor={colors.muted}
            maxLength={500}
            value={note}
            onChangeText={setNote}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button label={sent ? "Sent" : "Send"} onPress={() => void send()} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  icon: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  scrim: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(20,20,19,0.35)" },
  sheet: { maxHeight: "82%", backgroundColor: colors.paper, padding: 16, paddingBottom: 28, gap: 10 },
  title: { fontFamily: fonts.display, fontSize: 32, color: colors.ink },
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, padding: 12, color: colors.ink },
  note: { minHeight: 64, textAlignVertical: "top" },
  list: { maxHeight: 240 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  name: { fontWeight: "600", color: colors.ink },
  handle: { color: colors.muted, fontSize: 12 },
  check: { width: 18, height: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  checkOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  error: { color: colors.accent },
  });
}
