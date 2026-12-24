import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { api } from "../../src/api";
import { RecipeThumb } from "../../src/thumb";
import { colors, fonts } from "../../src/theme";
import { BackButton, useScreenTop } from "../../src/back-button";
import { Avatar, Button } from "../../src/ui";

type Profile = {
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  following: boolean;
  blockedByMe: boolean;
  postCount?: number;
  recipeCount?: number;
  followerCount?: number;
  followers?: number;
  followingCount?: number;
  recipes: { id: string; slug: string; title: string; image: string; video?: boolean }[];
};

export default function UserScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const top = useScreenTop();

  async function load() {
    const data = await api<{ profile: Profile }>(`/api/mobile/users/${username}`);
    setProfile(data.profile);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "That cook isn't here."));
  }, [username]);

  async function follow() {
    if (!profile) return;
    const next = !profile.following;
    setProfile({
      ...profile,
      following: next,
      followerCount: Math.max(0, (profile.followerCount ?? profile.followers ?? 0) + (next ? 1 : -1)),
    });
    try {
      await api("/api/mobile/follow", { method: "POST", body: JSON.stringify({ username: profile.username, on: next }) });
      await load();
    } catch {
      await load();
    }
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
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      <BackButton />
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
          <View style={styles.stats}>
            <View style={styles.stat}><Text style={styles.statValue}>{profile.postCount ?? profile.recipeCount ?? profile.recipes.length}</Text><Text style={styles.statLabel}>Posts</Text></View>
            <Pressable style={styles.stat} onPress={() => router.push(`/user/${profile.username}/follows?list=followers`)}><Text style={styles.statValue}>{profile.followerCount ?? profile.followers ?? 0}</Text><Text style={styles.statLabel}>Followers</Text></Pressable>
            <Pressable style={styles.stat} onPress={() => router.push(`/user/${profile.username}/follows?list=following`)}><Text style={styles.statValue}>{profile.followingCount ?? 0}</Text><Text style={styles.statLabel}>Following</Text></Pressable>
          </View>
          <View style={styles.actions}>
            <Button label={profile.following ? "Following" : "Follow"} onPress={() => void follow()} />
            <Button label={profile.blockedByMe ? "Unblock" : "Block"} tone="ghost" onPress={() => void block()} />
            <Button label="Report" tone="ghost" onPress={() => void report()} />
          </View>
          <View style={styles.grid}>
            {profile.recipes.map((recipe) => (
              <Pressable key={recipe.slug} style={styles.tile} onPress={() => router.push(`/recipe/${recipe.slug}`)}>
                <RecipeThumb uri={recipe.image} video={recipe.video} style={styles.image} />
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 40 },
  header: { flexDirection: "row", gap: 14, alignItems: "center", marginTop: 12 },
  title: { fontFamily: fonts.display, fontSize: 32, color: colors.ink },
  handle: { color: colors.muted },
  bio: { marginTop: 12, fontFamily: fonts.displayItalic, fontSize: 17, color: colors.ink },
  stats: { flexDirection: "row", marginTop: 16, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line, paddingVertical: 12 },
  stat: { flex: 1, alignItems: "center" },
  statValue: { fontFamily: fonts.display, fontSize: 22, color: colors.ink },
  statLabel: { marginTop: 2, color: colors.muted, fontSize: 11, fontWeight: "700", letterSpacing: 1.1, textTransform: "uppercase" },
  actions: { gap: 8, marginTop: 16 },
  grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 16, marginHorizontal: -16 },
  tile: { width: "50%" },
  image: { width: "100%", aspectRatio: 4 / 5, backgroundColor: colors.chip },
  error: { color: colors.accent },
});
