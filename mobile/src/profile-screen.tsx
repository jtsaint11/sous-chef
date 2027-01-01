import { Image } from "expo-image";
import { useRouter } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { Image as ImageIcon, MessageCircle, Settings } from "lucide-react-native";
import { OverflowMenu } from "./overflow-menu";
import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Share as NativeShare, StyleSheet, Text, View } from "react-native";
import { API, api, mediaUrl, posterUrl } from "./api";
import { BackButton, useScreenTop } from "./back-button";
import { ProfileLibrary } from "./profile-library";
import { useSession } from "./session";
import { useTheme, fonts } from "./theme";
import { Avatar, Button } from "./ui";
import { ENABLE_MESSAGES } from "./flags";
import { SafetyFooter } from "./safety";

export type CreatorProfile = {
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  coverUrl?: string;
  neighborhood?: string;
  role?: string;
  following?: boolean;
  blockedByMe?: boolean;
  isSelf?: boolean;
  postCount?: number;
  recipeCount?: number;
  followerCount?: number;
  followers?: number;
  followingCount?: number;
  likeCount?: number;
  recipes: { id: string; slug: string; title: string; image: string; video?: boolean; remixed?: boolean; likeCount?: number; cookCount?: number }[];
};

type SavedCard = { id: string; title: string; image: string; href: string; video?: boolean };

export function ProfileScreen({ username, own = false }: { username: string; own?: boolean }) {
  const { colors, scheme } = useTheme();
  const styles = makeStyles(colors, scheme);
  const router = useRouter();
  const { user } = useSession();
  const top = useScreenTop(8);
  const [profile, setProfile] = useState<CreatorProfile | null>(null);
  const [saved, setSaved] = useState<SavedCard[]>([]);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const self = own || Boolean(profile?.isSelf) || user?.username === username;

  const load = useCallback(async () => {
    const data = await api<{ profile: CreatorProfile }>(`/api/mobile/users/${username}`);
    setProfile(data.profile);
    if (own || data.profile.isSelf || user?.username === username) {
      const book = await api<{ saved: SavedCard[] }>("/api/mobile/cookbook").catch(() => ({ saved: [] as SavedCard[] }));
      setSaved((book.saved ?? []).filter((item) => item.href.startsWith("/recipes/")));
    } else {
      setSaved([]);
    }
  }, [own, user?.username, username]);

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "That cook isn't here."));
  }, [load]);

  const refreshProfile = useCallback(async () => {
    setRefreshing(true);
    try {
      await load();
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not refresh this profile.");
    } finally {
      setRefreshing(false);
    }
  }, [load]);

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

  async function share() {
    const url = `${API}/u/${username}`;
    try {
      await NativeShare.share({ message: url, url });
    } catch {
      // The share sheet can be dismissed without an error we need to show.
    }
  }

  async function copyLink() {
    const url = `${API}/u/${username}`;
    await Clipboard.setStringAsync(url);
  }

  const cover = profile?.recipes[0];
  const washUri = cover ? (cover.video ? posterUrl(cover.image) || mediaUrl(cover.image) : mediaUrl(cover.image)) : "";
  const headerUri = profile?.coverUrl ? mediaUrl(profile.coverUrl) : "";
  const recipeCount = profile?.recipeCount ?? profile?.recipes.length ?? 0;
  const followers = profile?.followerCount ?? profile?.followers ?? 0;

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      alwaysBounceVertical
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void refreshProfile()}
          tintColor={colors.accent}
          colors={[colors.accent]}
          progressBackgroundColor={colors.card}
        />
      }
    >
      <View style={[styles.hero, { paddingTop: top }]}>
        {headerUri ? (
          <Image source={{ uri: headerUri }} style={styles.header} contentFit="cover" />
        ) : washUri ? (
          <Image source={{ uri: washUri }} style={styles.cover} contentFit="cover" blurRadius={18} />
        ) : (
          <View style={styles.wash} />
        )}
        <View style={headerUri ? styles.headerScrim : styles.scrim} />
        <View style={styles.heroBar}>
          {own ? <View /> : <BackButton />}
          {self ? (
            <View style={styles.heroActions}>
              <Pressable accessibilityLabel="Change header photo" onPress={() => router.push("/edit-profile")} style={styles.iconBtn}>
                <ImageIcon size={18} color={colors.ink} />
              </Pressable>
              <View style={styles.iconBtn}>
                <OverflowMenu
                  label="Profile options"
                  items={[
                    { label: "Copy link", onPress: () => void copyLink() },
                    { label: "Share profile", onPress: () => void share() },
                  ]}
                />
              </View>
              <Pressable accessibilityLabel="Settings" onPress={() => router.push("/settings")} style={styles.iconBtn}>
                <Settings size={18} color={colors.ink} />
              </Pressable>
            </View>
          ) : (
            <View style={styles.iconBtn}>
              <OverflowMenu
                label="Profile options"
                items={[
                  { label: "Copy link", onPress: () => void copyLink() },
                  { label: "Share profile", onPress: () => void share() },
                ]}
              />
            </View>
          )}
        </View>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {profile ? (
        <>
          <View style={styles.identity}>
            <Pressable
              disabled={!self}
              accessibilityLabel={self ? "Edit profile photo" : undefined}
              onPress={() => self && router.push("/edit-profile")}
              style={styles.ringOuter}
            >
              <View style={styles.ringInner}>
                <Avatar name={profile.displayName} uri={profile.avatarUrl} size={92} />
              </View>
            </Pressable>
            <Text style={styles.title}>{profile.displayName}</Text>
            <Text style={styles.handle}>@{profile.username}</Text>
            {profile.role === "chef" || profile.neighborhood ? (
              <View style={styles.pills}>
                {profile.role === "chef" ? <Text style={styles.pill}>Chef</Text> : null}
                {profile.neighborhood ? <Text style={styles.pill}>{profile.neighborhood}</Text> : null}
              </View>
            ) : null}
            {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : self ? <Text style={styles.bioMuted}>Add a bio from Settings.</Text> : null}
          </View>

          <View style={styles.stats}>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{recipeCount}</Text>
              <Text style={styles.statLabel}>Recipes</Text>
            </View>
            <Pressable style={[styles.stat, styles.statSplit]} onPress={() => router.push(`/user/${profile.username}/follows?list=followers`)}>
              <Text style={styles.statValue}>{followers}</Text>
              <Text style={styles.statLabel}>Followers</Text>
            </Pressable>
            <Pressable style={[styles.stat, styles.statSplit]} onPress={() => router.push(`/user/${profile.username}/follows?list=following`)}>
              <Text style={styles.statValue}>{profile.followingCount ?? 0}</Text>
              <Text style={styles.statLabel}>Following</Text>
            </Pressable>
            <View style={[styles.stat, styles.statSplit]}>
              <Text style={styles.statValue}>{profile.likeCount ?? 0}</Text>
              <Text style={styles.statLabel}>Likes</Text>
            </View>
          </View>

          <View style={styles.actions}>
            {self ? (
              <>
                <View style={styles.actionGrow}>
                  <Button label="Edit Profile" tone="ghost" onPress={() => router.push("/edit-profile")} />
                </View>
              </>
            ) : (
              <>
                <View style={styles.actionGrow}>
                  <Button label={profile.following ? "Following" : "Follow"} tone={profile.following ? "ghost" : "accent"} onPress={() => void follow()} />
                </View>
                {ENABLE_MESSAGES ? (
                  <Pressable
                    onPress={() => router.push(user ? `/messages/new?to=${profile.username}` : "/sign-in")}
                    style={styles.messagePill}
                  >
                    <MessageCircle size={16} color={colors.ink} />
                    <Text style={styles.shareText}>Message</Text>
                  </Pressable>
                ) : null}
              </>
            )}
          </View>

          {profile.blockedByMe ? (
            <Text style={styles.blocked}>You blocked {profile.displayName}. Their cooking is hidden.</Text>
          ) : (
            <ProfileLibrary recipes={profile.recipes} saved={saved} own={self} name={profile.displayName} />
          )}

          {self ? null : (
            <SafetyFooter
              targetType="user"
              targetId={profile.username}
              username={profile.username}
              blocked={Boolean(profile.blockedByMe)}
              onDone={() => void load()}
            />
          )}
        </>
      ) : null}
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"], scheme: "light" | "dark") {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.paper },
    content: { paddingBottom: 48, flexGrow: 1 },
    hero: { height: 168, overflow: "hidden", backgroundColor: colors.chip },
    cover: { ...StyleSheet.absoluteFill, transform: [{ scale: 1.12 }] },
    header: { ...StyleSheet.absoluteFill },
    wash: {
      ...StyleSheet.absoluteFill,
      backgroundColor: scheme === "dark" ? "#2A211C" : "#F3E4D6",
    },
    scrim: {
      ...StyleSheet.absoluteFill,
      backgroundColor: scheme === "dark" ? "rgba(18,17,16,0.28)" : "rgba(250,249,246,0.22)",
    },
    headerScrim: {
      ...StyleSheet.absoluteFill,
      backgroundColor: scheme === "dark" ? "rgba(18,17,16,0.38)" : "rgba(20,20,19,0.22)",
    },
    heroBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 12 },
    heroActions: { flexDirection: "row", alignItems: "center", gap: 8 },
    iconBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: scheme === "dark" ? "rgba(28,26,24,0.82)" : "rgba(255,255,255,0.86)",
    },
    identity: { paddingHorizontal: 20, marginTop: -46 },
    ringOuter: {
      alignSelf: "flex-start",
      padding: 3,
      borderRadius: 999,
      backgroundColor: colors.paper,
    },
    ringInner: {
      padding: 3,
      borderRadius: 999,
      borderWidth: 2,
      borderColor: colors.accent,
    },
    title: { marginTop: 14, fontFamily: fonts.display, fontSize: 36, color: colors.ink, letterSpacing: -0.8 },
    handle: { marginTop: 4, color: colors.muted, fontSize: 14 },
    pills: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
    pill: {
      overflow: "hidden",
      borderRadius: 999,
      backgroundColor: colors.chip,
      color: colors.muted,
      paddingHorizontal: 10,
      paddingVertical: 5,
      fontSize: 11,
      fontWeight: "700",
      letterSpacing: 1.1,
      textTransform: "uppercase",
    },
    bio: { marginTop: 14, fontFamily: fonts.displayItalic, fontSize: 18, lineHeight: 26, color: colors.ink },
    bioMuted: { marginTop: 14, fontFamily: fonts.displayItalic, fontSize: 18, lineHeight: 26, color: colors.muted },
    stats: {
      marginTop: 18,
      marginHorizontal: 16,
      flexDirection: "row",
      backgroundColor: colors.card,
      borderRadius: 22,
      paddingVertical: 14,
    },
    stat: { flex: 1, alignItems: "center" },
    statSplit: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.line },
    statValue: { fontFamily: fonts.display, fontSize: 24, color: colors.ink },
    statLabel: { marginTop: 4, color: colors.muted, fontSize: 10, fontWeight: "700", letterSpacing: 1.2, textTransform: "uppercase" },
    actions: { flexDirection: "row", gap: 8, marginTop: 14, paddingHorizontal: 16, alignItems: "center" },
    actionGrow: { flex: 1 },
    sharePill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: colors.chip,
      borderRadius: 999,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    messagePill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: colors.chip,
      borderRadius: 999,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    shareText: { color: colors.ink, fontWeight: "700" },
    copyPill: {
      marginTop: 14,
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: colors.chip,
      borderRadius: 999,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    blocked: { marginTop: 20, paddingHorizontal: 20, color: colors.muted },
    error: { marginTop: 12, paddingHorizontal: 20, color: colors.accent },
  });
}
