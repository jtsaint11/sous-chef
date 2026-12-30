import * as Clipboard from "expo-clipboard";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { api } from "./api";
import type { SpokenRecipe } from "./dictate";
import { useTheme } from "./theme";

export function SocialCard({
  onOrganize,
  onUseNotes,
}: {
  onOrganize: (
    recipe: SpokenRecipe,
    source: "ai" | "local",
    meta?: { sourceUrl?: string; sourceCreatorName?: string; sourcePlatform?: string; originalRecipe?: boolean },
  ) => void;
  onUseNotes: () => void;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [originalRecipe, setOriginalRecipe] = useState(false);

  async function paste() {
    const text = await Clipboard.getStringAsync();
    if (text.trim()) setUrl(text.trim());
  }

  async function importLink() {
    const text = url.trim();
    if (!text) {
      setError("Paste a recipe link.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const data = await api<{ recipe?: SpokenRecipe; source?: "ai" | "local"; error?: string; sourceUrl?: string; sourceCreatorName?: string; sourcePlatform?: string }>("/api/recipes/import-link", {
        method: "POST",
        body: JSON.stringify({ url: text }),
      });
      if (!data.recipe) throw new Error(data.error || "Could not import that recipe.");
      onOrganize(data.recipe, data.source === "ai" ? "ai" : "local", {
        sourceUrl: data.sourceUrl,
        sourceCreatorName: data.sourceCreatorName,
        sourcePlatform: data.sourcePlatform,
        originalRecipe,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not import that recipe.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.card}>
      <TextInput
        style={styles.input}
        placeholder="Paste a recipe link"
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        autoCorrect={false}
        value={url}
        onChangeText={setUrl}
      />
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: originalRecipe }} onPress={() => setOriginalRecipe((value) => !value)} style={styles.checkRow}>
        <View style={[styles.box, originalRecipe ? { backgroundColor: colors.accent, borderColor: colors.accent } : null]} />
        <View style={{ flex: 1 }}>
          <Text style={styles.checkTitle}>This is my own original recipe</Text>
          <Text style={styles.help}>Publish your Reel or TikTok as a public recipe. Imports of other cooks stay private.</Text>
        </View>
      </Pressable>
      <Text style={styles.help}>Imports the recipe text only. Other cooks&apos; videos stay private in your Cookbook.</Text>
      <View style={styles.row}>
        <Pressable accessibilityRole="button" onPress={() => void paste()} style={styles.ghost}>
          <Text style={styles.ghostText}>Paste</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => void importLink()} disabled={busy} style={styles.importBtn}>
          <Text style={styles.importText}>{busy ? "Importing..." : "Import recipe"}</Text>
        </Pressable>
      </View>
      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.error}>{error}</Text>
          <Pressable accessibilityRole="button" onPress={onUseNotes}>
            <Text style={styles.notesLink}>Use Notes to Recipe</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    card: { gap: 10 },
    input: { minHeight: 48, borderRadius: 14, paddingHorizontal: 12, color: colors.ink, backgroundColor: colors.chip },
    help: { color: colors.muted, fontSize: 13 },
    row: { flexDirection: "row", gap: 8 },
    ghost: { minHeight: 44, paddingHorizontal: 14, borderRadius: 999, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
    ghostText: { color: colors.ink, fontWeight: "700" },
    importBtn: { flex: 1, minHeight: 44, borderRadius: 999, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
    importText: { color: "#FFFFFF", fontWeight: "700" },
    errorBox: { gap: 6 },
    error: { color: colors.accent },
    notesLink: { color: colors.accent, fontWeight: "700" },
    checkRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
    box: { width: 18, height: 18, borderRadius: 4, borderWidth: 1.5, borderColor: colors.line, marginTop: 2 },
    checkTitle: { color: colors.ink, fontWeight: "700" },
  });
}
