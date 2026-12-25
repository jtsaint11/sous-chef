import * as Clipboard from "expo-clipboard";
import { ClipboardPaste } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { api } from "./api";
import type { SpokenRecipe } from "./dictate";
import { useTheme, fonts } from "./theme";

export function NotesCard({ onOrganize }: { onOrganize: (recipe: SpokenRecipe, source: "ai" | "local") => void }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function paste() {
    const text = await Clipboard.getStringAsync();
    if (text.trim()) setNotes(text);
  }

  async function organize() {
    const text = notes.trim();
    if (text.length < 8) {
      setError("Paste a recipe or a few kitchen notes first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const data = await api<{ recipe?: SpokenRecipe; source?: "ai" | "local"; error?: string }>("/api/recipes/parse-voice", {
        method: "POST",
        body: JSON.stringify({ notes: text }),
      });
      if (!data.recipe?.ingredients?.length && !data.recipe?.steps?.length) throw new Error(data.error || "Could not organize those notes.");
      onOrganize(data.recipe, data.source === "ai" ? "ai" : "local");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not organize those notes.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel="Paste notes or a recipe" onPress={() => setOpen((value) => !value)} style={styles.head}>
        <View style={styles.icon}>
          <ClipboardPaste size={20} color={colors.ink} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Paste Notes or a Recipe</Text>
          <Text style={styles.copy}>Paste raw kitchen notes or a full recipe from anywhere. We will sort the ingredients, steps, and details.</Text>
        </View>
      </Pressable>
      {open ? (
        <View style={styles.body}>
          <TextInput
            style={styles.input}
            multiline
            placeholder="Lemon butter pasta, 1/2 lb pasta, boil then toss with butter."
            placeholderTextColor={colors.muted}
            value={notes}
            onChangeText={setNotes}
          />
          <View style={styles.row}>
            <Pressable accessibilityRole="button" onPress={() => void paste()} style={styles.ghost}>
              <Text style={styles.ghostText}>Paste</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => { setNotes(""); setError(""); }} style={styles.ghost}>
              <Text style={styles.ghostText}>Clear</Text>
            </Pressable>
          </View>
          <Pressable accessibilityRole="button" onPress={() => void organize()} disabled={busy} style={styles.organize}>
            <Text style={styles.organizeText}>{busy ? "Organizing..." : "Organize into Recipe"}</Text>
          </Pressable>
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    card: { borderWidth: 1, borderColor: colors.line, borderRadius: 20, backgroundColor: colors.card, overflow: "hidden" },
    head: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, minHeight: 64 },
    icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
    title: { fontFamily: fonts.display, fontSize: 22, color: colors.ink },
    copy: { marginTop: 2, color: colors.muted, fontSize: 13 },
    body: { gap: 10, paddingHorizontal: 14, paddingBottom: 14 },
    input: { minHeight: 140, borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 12, color: colors.ink, backgroundColor: colors.paper, textAlignVertical: "top" },
    row: { flexDirection: "row", gap: 8 },
    ghost: { minHeight: 44, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
    ghostText: { color: colors.ink, fontWeight: "700" },
    organize: { minHeight: 44, borderRadius: 12, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
    organizeText: { color: "#FFFFFF", fontWeight: "700" },
    error: { color: colors.accent },
  });
}
