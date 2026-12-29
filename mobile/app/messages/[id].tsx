import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { api } from "../../src/api";
import { BackButton, useScreenTop } from "../../src/back-button";
import { ThreadView, type ThreadPerson } from "../../src/thread-view";
import { ENABLE_MESSAGES } from "../../src/flags";
import { useTheme } from "../../src/theme";

type Share = { type: "recipe" | "post"; id: string; title: string; image: string; href: string; minutes: number; author: string };
type Message = { id: string; body: string; mine: boolean; createdAt: string; share: Share | null };
type Thread = ThreadPerson & { id: string; messages: Message[] };

export default function ThreadScreen() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const top = useScreenTop();
  const [thread, setThread] = useState<Thread | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!ENABLE_MESSAGES) router.replace("/");
  }, [router]);

  useEffect(() => {
    if (!id || id === "new") return;
    api<{ thread: Thread }>(`/api/mobile/messages/${id}`)
      .then((data) => setThread(data.thread))
      .catch((err) => setError(err instanceof Error ? err.message : "That conversation is gone."));
  }, [id]);

  if (!thread) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.paper, paddingTop: top, paddingHorizontal: 16 }}>
        <BackButton label="Messages" />
        <Text style={{ marginTop: 12, color: colors.muted }}>{error || "Opening conversation…"}</Text>
      </View>
    );
  }

  return (
    <ThreadView
      person={thread}
      conversationId={thread.id}
      initial={thread.messages}
      onSent={() => {
        void api<{ thread: Thread }>(`/api/mobile/messages/${thread.id}`).then((data) => setThread(data.thread));
      }}
    />
  );
}
