import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { Camera, ChevronRight, LogOut, Trash2, UserRound } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { api, uploadAvatar } from "../src/api";
import { AppearanceControl } from "../src/appearance";
import { BackButton, useScreenTop } from "../src/back-button";
import { useSession } from "../src/session";
import { useTheme, fonts } from "../src/theme";
import { Avatar } from "../src/ui";

export default function SettingsScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { user, setUser, signOut } = useSession();
  const router = useRouter();
  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [editing, setEditing] = useState(false);
  const top = useScreenTop();

  async function save() {
    setError("");
    try {
      const data = await api<{ user: NonNullable<typeof user> }>("/api/mobile/profile", {
        method: "PATCH",
        body: JSON.stringify({ displayName, bio }),
      });
      setUser(data.user);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    }
  }

  async function photo() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (result.canceled || !result.assets[0]) return;
    await uploadAvatar(result.assets[0].uri);
    const me = await api<{ user: NonNullable<typeof user> }>("/api/mobile/auth/me");
    setUser(me.user);
  }

  async function remove() {
    setError("");
    try {
      await api("/api/mobile/account", { method: "DELETE" });
      await signOut();
      router.replace("/sign-in");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete that account.");
    }
  }

  if (!user) {
    return (
      <View style={[styles.page, { paddingTop: top, paddingHorizontal: 16 }]}>
        <BackButton />
        <Text style={styles.title}>Settings</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      <BackButton />
      <Text style={styles.title}>Settings</Text>

      <Text style={styles.kicker}>Account</Text>
      <View style={styles.group}>
        <Pressable onPress={() => void photo()} style={styles.row}>
          <Avatar name={user.displayName} uri={user.avatarUrl} size={44} />
          <View style={styles.rowText}>
            <Text style={styles.rowTitle}>{user.displayName}</Text>
            <Text style={styles.rowSub}>@{user.username}</Text>
          </View>
          <Camera size={18} color={colors.muted} strokeWidth={1.8} />
        </Pressable>
        <Hairline />
        <Pressable onPress={() => setEditing((value) => !value)} style={styles.row}>
          <IconBubble>
            <UserRound size={16} color={colors.ink} strokeWidth={1.8} />
          </IconBubble>
          <View style={styles.rowText}>
            <Text style={styles.rowTitle}>Name and bio</Text>
            <Text style={styles.rowSub}>{user.bio || "Add a short kitchen bio"}</Text>
          </View>
          <ChevronRight size={18} color={colors.muted} strokeWidth={1.8} />
        </Pressable>
        {editing ? (
          <View style={styles.edit}>
            <TextInput style={styles.input} value={displayName} onChangeText={setDisplayName} placeholder="Display name" placeholderTextColor={colors.muted} />
            <TextInput style={[styles.input, styles.area]} multiline value={bio} onChangeText={setBio} placeholder="Bio" placeholderTextColor={colors.muted} />
            <Pressable onPress={() => void save()} style={styles.save}>
              <Text style={styles.saveText}>Save profile</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      <Text style={styles.kicker}>Appearance</Text>
      <View style={styles.group}>
        <View style={styles.appearance}>
          <AppearanceControl />
        </View>
      </View>

      <Pressable onPress={() => void signOut().then(() => router.replace("/sign-in"))} style={styles.signOut}>
        <LogOut size={16} color={colors.ink} strokeWidth={1.8} />
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>

      {user.isDemo ? <Text style={styles.note}>Demo cooks stay at the table.</Text> : confirm ? (
        <View style={styles.group}>
          <Text style={styles.notePad}>This deletes your account, recipes, plates, and messages.</Text>
          <Pressable onPress={() => void remove()} style={styles.row}>
            <Text style={[styles.rowTitle, { color: colors.accent }]}>Delete my account</Text>
          </Pressable>
          <Hairline />
          <Pressable onPress={() => setConfirm(false)} style={styles.row}>
            <Text style={styles.rowTitle}>Keep account</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable onPress={() => setConfirm(true)} style={styles.delete}>
          <Trash2 size={16} color={colors.accent} strokeWidth={1.8} />
          <Text style={styles.deleteText}>Delete account</Text>
        </Pressable>
      )}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </ScrollView>
  );
}

function Hairline() {
  const { colors } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginLeft: 68 }} />;
}

function IconBubble({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" }}>{children}</View>;
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.paper },
    content: { padding: 16, paddingBottom: 48 },
    title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink, marginBottom: 8 },
    kicker: { marginTop: 22, marginBottom: 8, marginLeft: 4, color: colors.muted, fontSize: 11, fontWeight: "700", letterSpacing: 1.2, textTransform: "uppercase" },
    group: { backgroundColor: colors.card, borderRadius: 20, overflow: "hidden" },
    row: { minHeight: 58, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
    rowText: { flex: 1 },
    rowTitle: { color: colors.ink, fontWeight: "600", fontSize: 16 },
    rowSub: { color: colors.muted, marginTop: 2, fontSize: 13 },
    edit: { gap: 8, paddingHorizontal: 14, paddingBottom: 14 },
    input: { backgroundColor: colors.chip, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, color: colors.ink },
    area: { minHeight: 84, textAlignVertical: "top" },
    save: { alignSelf: "flex-start", backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
    saveText: { color: "#FFFFFF", fontWeight: "700" },
    appearance: { padding: 14 },
    signOut: { marginTop: 22, minHeight: 48, borderRadius: 999, backgroundColor: colors.chip, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
    signOutText: { color: colors.ink, fontWeight: "700" },
    delete: { marginTop: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 10 },
    deleteText: { color: colors.accent, fontWeight: "700" },
    note: { marginTop: 16, color: colors.muted, textAlign: "center" },
    notePad: { color: colors.muted, paddingHorizontal: 14, paddingTop: 14 },
    error: { marginTop: 12, color: colors.accent },
  });
}
