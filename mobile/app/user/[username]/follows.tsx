import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { api } from "../../../src/api";
import { BackButton, useScreenTop } from "../../../src/back-button";
import { useTheme, fonts } from "../../../src/theme";
import { Avatar, Button } from "../../../src/ui";

type Person = {
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  isFollowing: boolean;
  isSelf: boolean;
};

export default function FollowsScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { username, list: rawList } = useLocalSearchParams<{ username: string; list?: string }>();
  const router = useRouter();
  const top = useScreenTop();
  const [list, setList] = useState<"followers" | "following">(rawList === "following" ? "following" : "followers");
  const [people, setPeople] = useState<Person[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api<{ people?: Person[] }>(`/api/mobile/users/${username}/follows?list=${list}`);
      setPeople(Array.isArray(data.people) ? data.people : []);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load that list.");
    }
  }, [username, list]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggle(person: Person) {
    const next = !person.isFollowing;
    setPeople((current) => current.map((item) => (item.username === person.username ? { ...item, isFollowing: next } : item)));
    try {
      await api("/api/mobile/follow", { method: "POST", body: JSON.stringify({ username: person.username, on: next }) });
    } catch {
      await load();
    }
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      <BackButton />
      <Text style={styles.title}>{list === "following" ? "Following" : "Followers"}</Text>
      <View style={styles.tabs}>
        {(["followers", "following"] as const).map((item) => (
          <Pressable key={item} onPress={() => setList(item)} style={styles.tab}>
            <Text style={[styles.tabText, list === item && styles.tabOn]}>{item === "followers" ? "Followers" : "Following"}</Text>
            {list === item ? <View style={styles.underline} /> : null}
          </Pressable>
        ))}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {people.length === 0 && !error ? <Text style={styles.empty}>{list === "followers" ? "No followers yet." : "Not following anyone yet."}</Text> : null}
      {people.map((person) => (
        <View key={person.username} style={styles.row}>
          <Pressable style={styles.person} onPress={() => router.push(`/user/${person.username}`)}>
            <Avatar name={person.displayName} uri={person.avatarUrl} size={44} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{person.displayName}</Text>
              <Text style={styles.handle}>@{person.username}</Text>
              {person.bio ? <Text style={styles.bio} numberOfLines={1}>{person.bio}</Text> : null}
            </View>
          </Pressable>
          {person.isSelf ? null : (
            <Button label={person.isFollowing ? "Following" : "Follow"} tone="ghost" onPress={() => void toggle(person)} />
          )}
        </View>
      ))}
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 48 },
  title: { fontFamily: fonts.display, fontSize: 36, color: colors.ink },
  tabs: { flexDirection: "row", marginTop: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  tab: { flex: 1, alignItems: "center", paddingVertical: 12 },
  tabText: { color: colors.muted, fontWeight: "600" },
  tabOn: { color: colors.ink },
  underline: { position: "absolute", left: "24%", right: "24%", bottom: 0, height: 2.5, borderTopLeftRadius: 99, borderTopRightRadius: 99, backgroundColor: colors.accent },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  person: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  name: { fontWeight: "600", color: colors.ink },
  handle: { color: colors.muted, fontSize: 13 },
  bio: { marginTop: 2, color: colors.body, fontSize: 13 },
  empty: { marginTop: 18, color: colors.muted },
  error: { marginTop: 12, color: colors.accent },
  });
}
