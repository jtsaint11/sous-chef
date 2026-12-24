import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { api } from "../../src/api";
import { RecipeThumb } from "../../src/thumb";
import { useSession } from "../../src/session";
import { colors, fonts } from "../../src/theme";
import { useScreenTop } from "../../src/back-button";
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
  const top = useScreenTop();

  useEffect(() => {
    if (!user) return;
    api<{ profile: Profile }>(`/api/mobile/users/${user.username}`).then((data) => setProfile(data.profile)).catch(() => undefined);
  }, [user]);

  if (!user) {
    return (
      <View style={[styles.page, { paddingTop: top }]}>
        <Text style={styles.title}>Profile</Text>
        <Button label="Sign in" onPress={() => router.push("/sign-in")} />
      </View>
    );
  }

  return (
    <ScrollView style={[styles.page, { paddingTop: top }]} contentContainerStyle={styles.content}>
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
          <Pressable key={recipe.slug} style={styles.tile} onPress={() => router.push(`/recipe/${recipe.slug}`)}>
            <RecipeThumb uri={recipe.image} video={recipe.video} style={styles.image} />
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper, padding: 16 },
  content: { paddingBottom: 40 },
  header: { flexDirection: "row", gap: 14, alignItems: "center" },
  title: { fontFamily: fonts.display, fontSize: 32, color: colors.ink },
  handle: { color: colors.muted },
  bio: { marginTop: 12, fontFamily: fonts.displayItalic, fontSize: 17, color: colors.ink },
  actions: { flexDirection: "row", gap: 8, marginTop: 16 },
  grid: { flexDirection: "row", flexWrap: "wrap", marginTop: 16, marginHorizontal: -16 },
  tile: { width: "50%" },
  image: { width: "100%", aspectRatio: 4 / 5, backgroundColor: colors.chip },
});
