import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { Camera, Image as ImageIcon } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { api, clearCover, mediaUrl, posterUrl, uploadAvatar, uploadCover } from "../src/api";
import { BackButton, useScreenTop } from "../src/back-button";
import type { CreatorProfile } from "../src/profile-screen";
import { useSession } from "../src/session";
import { useTheme, fonts } from "../src/theme";
import { Avatar } from "../src/ui";

const BIO_MAX = 280;

export default function EditProfileScreen() {
  const { colors, scheme } = useTheme();
  const styles = makeStyles(colors, scheme);
  const { user, setUser } = useSession();
  const router = useRouter();
  const top = useScreenTop();
  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? "");
  const [coverUrl, setCoverUrl] = useState("");
  const [washUrl, setWashUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    api<{ profile: CreatorProfile }>(`/api/mobile/users/${user.username}`)
      .then((data) => {
        setDisplayName(data.profile.displayName);
        setBio(data.profile.bio);
        setAvatarUrl(data.profile.avatarUrl);
        setCoverUrl(data.profile.coverUrl ?? "");
        const recipe = data.profile.recipes[0];
        setWashUrl(recipe ? (recipe.video ? posterUrl(recipe.image) || mediaUrl(recipe.image) : mediaUrl(recipe.image)) : "");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load your profile."));
  }, [user]);

  async function pickAvatar() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (result.canceled || !result.assets[0]) return;
    setError("");
    try {
      const url = await uploadAvatar(result.assets[0].uri);
      setAvatarUrl(url);
      const me = await api<{ user: NonNullable<typeof user> }>("/api/mobile/auth/me");
      setUser(me.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that photo.");
    }
  }

  async function pickCover() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [16, 9], quality: 0.8 });
    if (result.canceled || !result.assets[0]) return;
    setError("");
    try {
      const url = await uploadCover(result.assets[0].uri);
      setCoverUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that header photo.");
    }
  }

  async function resetCover() {
    setError("");
    try {
      await clearCover();
      setCoverUrl("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset that header photo.");
    }
  }

  async function save() {
    setBusy(true);
    setError("");
    try {
      const data = await api<{ user: NonNullable<typeof user> }>("/api/mobile/profile", {
        method: "PATCH",
        body: JSON.stringify({ displayName, bio }),
      });
      setUser({ ...data.user, avatarUrl });
      router.back();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
      setBusy(false);
    }
  }

  if (!user) {
    return (
      <View style={[styles.page, { paddingTop: top, paddingHorizontal: 16 }]}>
        <BackButton />
        <Text style={styles.title}>Edit profile</Text>
      </View>
    );
  }

  const headerUri = coverUrl ? mediaUrl(coverUrl) : "";

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      <BackButton />
      <Text style={styles.title}>Edit profile</Text>

      <View style={styles.banner}>
        {headerUri ? (
          <Image source={{ uri: headerUri }} style={styles.bannerImage} contentFit="cover" />
        ) : washUrl ? (
          <Image source={{ uri: washUrl }} style={styles.bannerWash} contentFit="cover" blurRadius={18} />
        ) : (
          <View style={styles.bannerFallback} />
        )}
        <View style={styles.bannerScrim} />
        <View style={styles.bannerActions}>
          <Pressable onPress={() => void pickCover()} style={styles.bannerBtn}>
            <ImageIcon size={16} color={colors.ink} strokeWidth={1.8} />
            <Text style={styles.bannerBtnText}>{headerUri ? "Change header" : "Add header photo"}</Text>
          </Pressable>
          {headerUri ? (
            <Pressable onPress={() => void resetCover()} style={styles.bannerGhost}>
              <Text style={styles.bannerGhostText}>Remove</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <Pressable onPress={() => void pickAvatar()} style={styles.avatarRow}>
        <Avatar name={displayName || user.displayName} uri={avatarUrl} size={84} />
        <View style={styles.avatarCopy}>
          <Text style={styles.avatarTitle}>Profile photo</Text>
          <Text style={styles.avatarSub}>Tap to choose a new photo</Text>
        </View>
        <Camera size={18} color={colors.muted} strokeWidth={1.8} />
      </Pressable>

      <Text style={styles.label}>Name</Text>
      <TextInput style={styles.input} value={displayName} onChangeText={setDisplayName} placeholder="Display name" placeholderTextColor={colors.muted} maxLength={60} />
      <Text style={styles.label}>Bio</Text>
      <TextInput
        style={[styles.input, styles.area]}
        multiline
        value={bio}
        onChangeText={setBio}
        placeholder="A short kitchen bio"
        placeholderTextColor={colors.muted}
        maxLength={BIO_MAX}
      />
      <Text style={styles.count}>{bio.length}/{BIO_MAX}</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable onPress={() => void save()} disabled={busy} style={styles.save}>
        <Text style={styles.saveText}>{busy ? "Saving..." : "Save"}</Text>
      </Pressable>
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"], scheme: "light" | "dark") {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.paper },
    content: { padding: 16, paddingBottom: 48 },
    title: { fontFamily: fonts.display, fontSize: 36, color: colors.ink, marginBottom: 16 },
    banner: { height: 168, borderRadius: 22, overflow: "hidden", backgroundColor: colors.chip, marginBottom: 16 },
    bannerImage: { ...StyleSheet.absoluteFill },
    bannerWash: { ...StyleSheet.absoluteFill, transform: [{ scale: 1.12 }] },
    bannerFallback: { ...StyleSheet.absoluteFill, backgroundColor: scheme === "dark" ? "#2A211C" : "#F3E4D6" },
    bannerScrim: {
      ...StyleSheet.absoluteFill,
      backgroundColor: scheme === "dark" ? "rgba(18,17,16,0.28)" : "rgba(20,20,19,0.18)",
    },
    bannerActions: { position: "absolute", left: 12, right: 12, bottom: 12, flexDirection: "row", alignItems: "center", gap: 8 },
    bannerBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: scheme === "dark" ? "rgba(28,26,24,0.88)" : "rgba(255,255,255,0.9)",
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    bannerBtnText: { color: colors.ink, fontWeight: "700", fontSize: 13 },
    bannerGhost: {
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 8,
      backgroundColor: scheme === "dark" ? "rgba(28,26,24,0.72)" : "rgba(255,255,255,0.78)",
    },
    bannerGhostText: { color: colors.ink, fontWeight: "700", fontSize: 13 },
    avatarRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 14,
      marginBottom: 18,
    },
    avatarCopy: { flex: 1 },
    avatarTitle: { color: colors.ink, fontWeight: "700", fontSize: 16 },
    avatarSub: { color: colors.muted, marginTop: 2, fontSize: 13 },
    label: { color: colors.muted, fontSize: 12, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 6 },
    input: { backgroundColor: colors.card, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, color: colors.ink, marginBottom: 14 },
    area: { minHeight: 110, textAlignVertical: "top" },
    count: { alignSelf: "flex-end", color: colors.muted, fontSize: 12, marginTop: -8, marginBottom: 12 },
    error: { color: colors.accent, marginBottom: 12 },
    save: { backgroundColor: colors.accent, borderRadius: 999, alignItems: "center", paddingVertical: 14 },
    saveText: { color: "#FFFFFF", fontWeight: "700" },
  });
}
