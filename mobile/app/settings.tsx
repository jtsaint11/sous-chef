import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput } from "react-native";
import { api, uploadAvatar } from "../src/api";
import { useSession } from "../src/session";
import { useTheme, fonts } from "../src/theme";
import { BackButton, useScreenTop } from "../src/back-button";
import { Button } from "../src/ui";
import { AppearanceControl } from "../src/appearance";

export default function SettingsScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { user, setUser, signOut } = useSession();
  const router = useRouter();
  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const top = useScreenTop();

  async function save() {
    setError("");
    try {
      const data = await api<{ user: NonNullable<typeof user> }>("/api/mobile/profile", {
        method: "PATCH",
        body: JSON.stringify({ displayName, bio }),
      });
      setUser(data.user);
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

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      <BackButton />
      <Text style={styles.title}>Settings</Text>
      <AppearanceControl />
      <Button label="Change photo" tone="ghost" onPress={() => void photo()} />
      <TextInput style={styles.input} value={displayName} onChangeText={setDisplayName} placeholder="Display name" placeholderTextColor={colors.muted} />
      <TextInput style={[styles.input, styles.area]} multiline value={bio} onChangeText={setBio} placeholder="Bio" placeholderTextColor={colors.muted} />
      <Button label="Save profile" onPress={() => void save()} />
      <Button label="Sign out" tone="ghost" onPress={() => void signOut().then(() => router.replace("/sign-in"))} />
      {user?.isDemo ? <Text style={styles.note}>Demo cooks stay at the table.</Text> : confirm ? (
        <>
          <Text style={styles.note}>This deletes your account, recipes, plates, and messages.</Text>
          <Button label="Delete my account" tone="accent" onPress={() => void remove()} />
          <Button label="Keep account" tone="ghost" onPress={() => setConfirm(false)} />
        </>
      ) : (
        <Button label="Delete account" tone="ghost" onPress={() => setConfirm(true)} />
      )}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, gap: 12 },
  title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink },
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, padding: 12, color: colors.ink },
  area: { minHeight: 90, textAlignVertical: "top" },
  note: { color: colors.muted },
  error: { color: colors.accent },
  });
}
