import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { API, readToken } from "./api";
import type { SpokenRecipe } from "./dictate";
import { useTheme } from "./theme";

export function PhotoCard({ onOrganize }: { onOrganize: (recipe: SpokenRecipe) => void }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function choose(fromCamera: boolean) {
    setError("");
    const permission = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError(fromCamera ? "Camera access is needed to photograph a recipe." : "Photo library access is needed to choose a recipe photo.");
      return;
    }
    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.8 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 });
    if (result.canceled || !result.assets[0]?.uri) return;
    setBusy(true);
    try {
      const token = await readToken();
      const uploaded = await FileSystem.uploadAsync(`${API}/api/recipes/import-photo`, result.assets[0].uri, {
        httpMethod: "POST",
        uploadType: FileSystem.FileSystemUploadType.MULTIPART,
        fieldName: "file",
        mimeType: "image/jpeg",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        sessionType: FileSystem.FileSystemSessionType.FOREGROUND,
      });
      const data = JSON.parse(uploaded.body || "{}") as { recipe?: SpokenRecipe; error?: string };
      if (uploaded.status >= 400 || !data.recipe) throw new Error(data.error || "Could not read that recipe photo.");
      onOrganize(data.recipe);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read that recipe photo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.help}>Cookbook, magazine, or recipe card. The photo is read for the recipe text only.</Text>
      <View style={styles.row}>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => void choose(true)} style={styles.importBtn}>
          <Text style={styles.importText}>{busy ? "Reading" : "Take Photo"}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => void choose(false)} style={styles.ghost}>
          <Text style={styles.ghostText}>Choose Photo</Text>
        </Pressable>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    card: { marginTop: 10, gap: 8 },
    help: { color: colors.muted, fontSize: 13 },
    row: { flexDirection: "row", gap: 8 },
    importBtn: { backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10 },
    importText: { color: "#FFFFFF", fontWeight: "600" },
    ghost: { borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10 },
    ghostText: { color: colors.ink, fontWeight: "600" },
    error: { color: colors.accent },
  });
}
