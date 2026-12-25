import { useRouter } from "expo-router";
import { GitFork } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSession } from "./session";
import { useTheme, fonts } from "./theme";
import { RecipeThumb } from "./thumb";

export function RemixAttribution({
  slug,
  title,
  username,
}: {
  slug: string;
  title: string;
  username: string;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  return (
    <Pressable accessibilityRole="link" onPress={() => router.push(`/recipe/${slug}`)} style={styles.pill}>
      <GitFork size={14} color={colors.accent} strokeWidth={1.8} />
      <Text style={styles.pillText} numberOfLines={2}>
        Remixed from {title} by @{username}
      </Text>
    </Pressable>
  );
}

export function RemixButton({ slug, compact = false }: { slug: string; compact?: boolean }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  const { user } = useSession();
  function open() {
    if (!user) {
      router.push("/sign-in");
      return;
    }
    router.push(`/recipe/${slug}/remix`);
  }
  if (compact) {
    return (
      <Pressable accessibilityLabel="Remix" onPress={open} style={styles.compact}>
        <GitFork size={18} color={colors.ink} strokeWidth={1.6} />
      </Pressable>
    );
  }
  return (
    <Pressable accessibilityLabel="Remix" onPress={open} style={styles.button}>
      <GitFork size={16} color={colors.ink} strokeWidth={1.8} />
      <Text style={styles.buttonText}>Remix</Text>
    </Pressable>
  );
}

export function RemixList({
  slug,
  remixes,
}: {
  slug: string;
  remixes: { id: string; slug: string; title: string; image: string; username: string }[];
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <GitFork size={18} color={colors.accent} strokeWidth={1.8} />
        <Text style={styles.cardTitle}>Remixes</Text>
        <Text style={styles.badge}>
          {remixes.length} {remixes.length === 1 ? "remix" : "remixes"}
        </Text>
      </View>
      {remixes.length === 0 ? <Text style={styles.empty}>No remixes yet. Spin your own take on this recipe.</Text> : null}
      {remixes.map((item) => (
        <Pressable key={item.id} onPress={() => router.push(`/recipe/${item.slug}`)} style={styles.row}>
          <RecipeThumb uri={item.image} style={styles.thumb} />
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{item.title}</Text>
            <Text style={styles.rowMeta}>@{item.username}</Text>
          </View>
        </Pressable>
      ))}
      <RemixButton slug={slug} />
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    pill: {
      alignSelf: "flex-start",
      maxWidth: "100%",
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.chip,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 7,
    },
    pillText: { flexShrink: 1, color: colors.ink, fontSize: 13, fontWeight: "600" },
    button: {
      minHeight: 40,
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.card,
      borderRadius: 8,
      paddingHorizontal: 12,
    },
    buttonText: { color: colors.ink, fontWeight: "700", fontSize: 14 },
    compact: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
    card: { marginTop: 22, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 16, gap: 8 },
    cardHead: { flexDirection: "row", alignItems: "center", gap: 8, borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 10, marginBottom: 4 },
    cardTitle: { flex: 1, fontFamily: fonts.display, fontSize: 24, color: colors.ink },
    badge: { color: colors.muted, backgroundColor: colors.chip, overflow: "hidden", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4, fontSize: 11, fontWeight: "700" },
    empty: { color: colors.muted, lineHeight: 20 },
    row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 6 },
    thumb: { width: 56, height: 56, borderRadius: 10, backgroundColor: colors.chip },
    rowTitle: { color: colors.ink, fontWeight: "700" },
    rowMeta: { color: colors.muted, marginTop: 2 },
  });
}
