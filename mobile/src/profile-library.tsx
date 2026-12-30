import { useRouter } from "expo-router";
import { Bookmark, ChefHat, GitFork } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ProfileGrid, type ProfileTile } from "./profile-grid";
import { useTheme, fonts } from "./theme";

type RecipeCard = { id: string; slug: string; title: string; image: string; video?: boolean; remixed?: boolean; likeCount?: number; cookCount?: number };
type SavedCard = { id: string; title: string; image: string; href: string; video?: boolean };

export function ProfileLibrary({
  recipes,
  saved = [],
  own = false,
  name,
}: {
  recipes: RecipeCard[];
  saved?: SavedCard[];
  own?: boolean;
  name: string;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  const [tab, setTab] = useState<"recipes" | "remixes" | "saved">("recipes");
  const originals = recipes.filter((recipe) => !recipe.remixed);
  const remixes = recipes.filter((recipe) => recipe.remixed);

  const tabs: { id: typeof tab; label: string; icon: ReactNode }[] = [
    { id: "recipes", label: "Recipes", icon: <ChefHat size={15} color={tab === "recipes" ? colors.ink : colors.muted} /> },
    { id: "remixes", label: "Remixes", icon: <GitFork size={15} color={tab === "remixes" ? colors.ink : colors.muted} /> },
    ...(own ? [{ id: "saved" as const, label: "Saved", icon: <Bookmark size={15} color={tab === "saved" ? colors.ink : colors.muted} /> }] : []),
  ];

  const items: ProfileTile[] =
    tab === "remixes"
      ? remixes.map((recipe) => ({ key: recipe.slug, href: `/recipe/${recipe.slug}`, image: recipe.image, title: recipe.title, video: recipe.video, likes: recipe.likeCount, cookCount: recipe.cookCount }))
      : tab === "saved"
          ? saved.map((item) => ({ key: item.id, href: mobileHref(item.href), image: item.image, title: item.title, video: item.video }))
          : originals.map((recipe) => ({ key: recipe.slug, href: `/recipe/${recipe.slug}`, image: recipe.image, title: recipe.title, video: recipe.video, likes: recipe.likeCount, cookCount: recipe.cookCount }));

  const empty =
    tab === "remixes"
      ? { title: "No remixes yet", body: own ? "Open a recipe you love and make it yours." : `${name} hasn't remixed a recipe yet.` }
      : tab === "saved"
          ? { title: "Nothing saved yet", body: "Save recipes you want to cook later." }
          : { title: own ? "Your kitchen is waiting" : "No recipes yet", body: own ? "Share the first recipe from this kitchen." : `${name} hasn't published a recipe yet.` };

  return (
    <View>
      <View style={styles.tabs}>
        {tabs.map((item) => (
          <Pressable key={item.id} onPress={() => setTab(item.id)} style={styles.tab}>
            <View style={styles.tabInner}>
              {item.icon}
              <Text style={[styles.label, tab === item.id ? styles.on : null]}>{item.label}</Text>
            </View>
            {tab === item.id ? <View style={styles.underline} /> : null}
          </Pressable>
        ))}
      </View>
      {items.length ? (
        <ProfileGrid items={items} />
      ) : (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{empty.title}</Text>
          <Text style={styles.emptyBody}>{empty.body}</Text>
          {own && tab === "recipes" ? (
            <Pressable style={styles.cta} onPress={() => router.push("/(tabs)/create")}>
              <Text style={styles.ctaText}>Share Your First Recipe</Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </View>
  );
}

function mobileHref(href: string) {
  if (href.startsWith("/recipes/")) return `/recipe/${href.slice("/recipes/".length)}`;
  return href;
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    tabs: { flexDirection: "row", marginTop: 18, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
    tab: { flex: 1, alignItems: "center", paddingTop: 10 },
    tabInner: { flexDirection: "row", alignItems: "center", gap: 5, paddingBottom: 10 },
    label: { color: colors.muted, fontWeight: "700", fontSize: 12 },
    on: { color: colors.ink },
    underline: { height: 2, alignSelf: "stretch", marginHorizontal: 16, borderRadius: 99, backgroundColor: colors.accent },
    empty: { paddingHorizontal: 28, paddingVertical: 48, alignItems: "center" },
    emptyTitle: { fontFamily: fonts.display, fontSize: 28, color: colors.ink, textAlign: "center" },
    emptyBody: { marginTop: 8, color: colors.muted, textAlign: "center", lineHeight: 20 },
    cta: { marginTop: 20, backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12 },
    ctaText: { color: "#FFFFFF", fontWeight: "700" },
  });
}
