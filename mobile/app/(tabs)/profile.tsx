import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { api, mediaUrl } from "../../src/api";
import { useSession } from "../../src/session";
import { colors, fonts } from "../../src/theme";
import { SendButton } from "../../src/send";
import { Avatar, Button } from "../../src/ui";

type Profile = {
  displayName: string;
  username: string;
  bio: string;
  avatarUrl: string;
  recipes: { id: string; slug: string; title: string; image: string; video?: boolean }[];
};

export default function ProfileScreen() {
  const { user } = useSession();
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    if (!user) return;
    api<{ profile: Profile }>(`/api/mobile/users/${user.username}`).then((data) => setProfile(data.profile)).catch(() => undefined);
  }, [user]);

  if (!user) {
    return (
      <View style={styles.page}>
        <Text style={styles.title}>Profile</Text>
        <Button label="Sign in" onPress={() => router.push("/sign-in")} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Avatar name={user.displayName} uri={profile?.avatarUrl || user.avatarUrl} size={72} />
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{profile?.displayName || user.displayName}</Text>
          <Text style={styles.handle}>@{user.username}</Text>
        </View>
      </View>
      {profile?.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
      <View style={styles.actions}>
        <Button label="Edit profile" tone="ghost" onPress={() => router.push("/settings")} />
        <Button label="Settings" tone="ghost" onPress={() => router.push("/settings")} />
      </View>
      <View style={styles.grid}>
        {profile?.recipes.map((recipe) => (
          <View key={recipe.slug} style={styles.tile}>
            <Pressable onPress={() => router.push(`/recipe/${recipe.slug}`)}>
              <Image source={{ uri: mediaUrl(recipe.video && recipe.image.startsWith("/api/media/") ? `${recipe.image}/poster` : recipe.image) }} style={styles.image} contentFit="cover" />
            </Pressable>
            <View style={styles.send}><SendButton targetType="recipe" targetId={recipe.id} /></View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper, padding: 16, paddingTop: 64 },
  content: { paddingBottom: 40 },
  header: { flexDirection: "row", gap: 14, alignItems: "center" },
  title: { fontFamily: fonts.display, fontSize: 32, color: colors.ink },
  handle: { color: colors.muted },
  bio: { marginTop: 12, fontFamily: fonts.displayItalic, fontSize: 17, color: colors.ink },
  actions: { flexDirection: "row", gap: 8, marginTop: 16 },
  grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 16 },
  tile: { width: "33.33%", padding: 1, position: "relative" },
  send: { position: "absolute", right: 2, bottom: 2, backgroundColor: "rgba(250,249,246,0.92)" },
  image: { width: "100%", aspectRatio: 1, backgroundColor: colors.chip },
});
