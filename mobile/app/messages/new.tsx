import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { api } from "../../src/api";
import { BackButton, useScreenTop } from "../../src/back-button";
import { ThreadView, type ThreadPerson } from "../../src/thread-view";
import { ENABLE_MESSAGES } from "../../src/flags";
import { useTheme } from "../../src/theme";

export default function NewThreadScreen() {
  const { colors } = useTheme();
  const { to } = useLocalSearchParams<{ to: string }>();
  const router = useRouter();
  const top = useScreenTop();
  const [person, setPerson] = useState<ThreadPerson | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!ENABLE_MESSAGES) router.replace("/");
  }, [router]);

  useEffect(() => {
    if (!to) return;
    api<{ conversationId: string | null; person: ThreadPerson }>(`/api/mobile/messages/with/${to}`)
      .then((data) => {
        if (data.conversationId) router.replace(`/messages/${data.conversationId}`);
        else setPerson(data.person);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "That cook isn't here."));
  }, [to, router]);

  if (!person) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.paper, paddingTop: top, paddingHorizontal: 16 }}>
        <BackButton label="Messages" />
        <Text style={{ marginTop: 12, color: colors.muted }}>{error || "Opening conversation…"}</Text>
      </View>
    );
  }

  return <ThreadView person={person} conversationId="" initial={[]} onSent={(conversationId) => router.replace(`/messages/${conversationId}`)} />;
}
