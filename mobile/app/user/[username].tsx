import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { api, mediaUrl } from "../../src/api";
import { colors, fonts } from "../../src/theme";
import { SendButton } from "../../src/send";
import { Avatar, Button } from "../../src/ui";

type Profile = {
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  following: boolean;
  blockedByMe: boolean;
  recipes: { id: string; slug: string; title: string; image: string; video?: boolean }[];
};

export default function UserScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState("");

  async function load() {
    const data = await api<{ profile: Profile }>(`/api/mobile/users/${username}`);
    setProfile(data.profile);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "That cook isn't here."));
  }, [username]);

  async function follow() {
    if (!profile) return;
    await api("/api/mobile/follow", { method: "POST", body: JSON.stringify({ username: profile.username, on: !profile.following }) });
    await load();
  }

  async function block() {
    if (!profile) return;
    await api("/api/mobile/block", { method: "POST", body: JSON.stringify({ username: profile.username, on: !profile.blockedByMe }) });
    await load();
  }

  async function report() {
    if (!profile) return;
    await api("/api/mobile/report", { method: "POST", body: JSON.stringify({ targetType: "user", targetId: profile.username, reason: "other" }) });
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.back()}><Text style={styles.back}>Back</Text></Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {profile ? (
        <>
          <View style={styles.header}>
            <Avatar name={profile.displayName} uri={profile.avatarUrl} size={72} />
            <View>
              <Text style={styles.title}>{profile.displayName}</Text>
              <Text style={styles.handle}>@{profile.username}</Text>
            </View>
          </View>
          {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
          <View style={styles.actions}>
            <Button label={profile.following ? "Following" : "Follow"} onPress={() => void follow()} />
            <Button label={profile.blockedByMe ? "Unblock" : "Block"} tone="ghost" onPress={() => void block()} />
            <Button label="Report" tone="ghost" onPress={() => void report()} />
          </View>
          <View style={styles.grid}>
            {profile.recipes.map((recipe) => (
              <View key={recipe.slug} style={styles.tile}>
                <Pressable onPress={() => router.push(`/recipe/${recipe.slug}`)}>
                  <Image source={{ uri: mediaUrl(recipe.video && recipe.image.startsWith("/api/media/") ? `${recipe.image}/poster` : recipe.image) }} style={styles.image} contentFit="cover" />
                </Pressable>
                <View style={styles.send}><SendButton targetType="recipe" targetId={recipe.id} /></View>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingTop: 64, paddingBottom: 40 },
  back: { color: colors.accent, fontWeight: "600" },
  header: { flexDirection: "row", gap: 14, alignItems: "center", marginTop: 12 },
  title: { fontFamily: fonts.display, fontSize: 32, color: colors.ink },
  handle: { color: colors.muted },
  bio: { marginTop: 12, fontFamily: fonts.displayItalic, fontSize: 17, color: colors.ink },
  actions: { gap: 8, marginTop: 16 },
  grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 16 },
  tile: { width: "33.33%", padding: 1, position: "relative" },
  send: { position: "absolute", right: 2, bottom: 2, backgroundColor: "rgba(250,249,246,0.92)" },
  image: { width: "100%", aspectRatio: 1, backgroundColor: colors.chip },
  error: { color: colors.accent },
});
