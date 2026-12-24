import { useRouter } from "expo-router";
import { Plus } from "lucide-react-native";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useTheme } from "./theme";
import { Avatar } from "./ui";

export type BiteItem = {
  id: string;
  mediaUrl: string;
  kind: "image" | "video";
  posterUrl: string | null;
  caption: string;
  recipeSlug: string | null;
  createdAt: string;
  seen: boolean;
};

export type BiteGroup = {
  username: string;
  displayName: string;
  avatarUrl: string;
  hue: number;
  hasUnseen: boolean;
  isSelf: boolean;
  bites: BiteItem[];
};

export type BiteTrayData = {
  groups: BiteGroup[];
  me: { username: string; displayName: string; avatarUrl: string; hue: number } | null;
  myRecipes: { slug: string; title: string }[];
};

const accent = "#D9531E";
const seenRing = "#D6D1C7";
const muted = "#78716C";

export function BitesTray({ tray, signedIn }: { tray: BiteTrayData | null; signedIn: boolean }) {
  const { colors } = useTheme();
  const router = useRouter();
  const groups = tray?.groups ?? [];
  const mine = groups.find((group) => group.isSelf) ?? null;
  const others = groups.filter((group) => !group.isSelf);
  if (!signedIn && others.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: colors.muted }]}>Bites</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {signedIn && tray?.me ? (
          <View style={styles.item}>
            <Pressable
              accessibilityLabel={mine ? "Your Bite" : "Add a Bite"}
              onPress={() => (mine ? router.push(`/bites/${mine.username}`) : router.push(signedIn ? "/bites/new" : "/sign-in"))}
              style={[styles.ring, { borderColor: mine ? (mine.hasUnseen ? accent : seenRing) : colors.line, backgroundColor: colors.paper }]}
            >
              <Avatar name={tray.me.displayName} uri={tray.me.avatarUrl} size={56} />
            </Pressable>
            <Pressable accessibilityLabel="Add a Bite" onPress={() => router.push("/bites/new")} style={[styles.plus, { borderColor: colors.paper }]}>
              <Plus size={12} color="#fff" strokeWidth={2.4} />
            </Pressable>
            <Text style={[styles.name, { color: colors.muted }]} numberOfLines={1}>
              Your Bite
            </Text>
          </View>
        ) : null}
        {others.map((group) => (
          <Pressable key={group.username} style={styles.item} onPress={() => router.push(`/bites/${group.username}`)}>
            <View style={[styles.ring, { borderColor: group.hasUnseen ? accent : seenRing, backgroundColor: colors.paper }]}>
              <Avatar name={group.displayName} uri={group.avatarUrl} size={56} />
            </View>
            <Text style={[styles.name, { color: colors.muted }]} numberOfLines={1}>
              {group.displayName.split(" ")[0]}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingBottom: 8 },
  label: { color: muted, fontSize: 11, fontWeight: "700", letterSpacing: 1.4, textTransform: "uppercase", marginBottom: 10 },
  row: { gap: 14, paddingRight: 8 },
  item: { width: 68, alignItems: "center" },
  ring: { width: 64, height: 64, borderRadius: 32, borderWidth: 2, alignItems: "center", justifyContent: "center", backgroundColor: "#FAF9F6" },
  plus: { position: "absolute", right: 2, top: 44, width: 20, height: 20, borderRadius: 10, backgroundColor: accent, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#FAF9F6" },
  name: { marginTop: 6, color: muted, fontSize: 11, maxWidth: 68, textAlign: "center" },
});
