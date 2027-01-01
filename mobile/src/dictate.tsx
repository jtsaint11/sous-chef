import { Mic } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { api } from "./api";
import { useTheme, fonts } from "./theme";

export type SpokenRecipe = {
  title: string;
  description: string;
  prep: number;
  cook: number;
  servings: number;
  difficulty?: "easy" | "medium" | "chef";
  tags: string[];
  ingredients: { amount: string; unit: string; name: string; note: string; group?: string }[];
  steps: { title?: string; body: string; note?: string; minutes: string }[];
};

export function DictateCard({ onOrganize }: { onOrganize: (recipe: SpokenRecipe, source: "ai" | "local") => void }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [open, setOpen] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  async function organize() {
    const spoken = transcript.replace(/\s+/g, " ").trim();
    if (spoken.length < 8) {
      setError("Say a title, what you need, and the steps, then organize.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const data = await api<{ recipe?: SpokenRecipe; source?: "ai" | "local"; error?: string }>("/api/recipes/parse-voice", {
        method: "POST",
        body: JSON.stringify({ transcript: spoken }),
      });
      if (!data.recipe?.title) throw new Error(data.error || "Could not organize that recipe.");
      onOrganize(data.recipe, data.source === "ai" ? "ai" : "local");
      setNote(data.source === "ai" ? "Organized with passata AI" : "Organized on this phone");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not organize that recipe.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel="Speak a recipe" onPress={() => setOpen((value) => !value)} style={styles.head}>
        <View style={styles.mic}>
          <Mic size={20} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Speak a recipe</Text>
          <Text style={styles.copy}>Talk through the dish. We will sort the ingredients and steps.</Text>
        </View>
      </Pressable>
      {open ? (
        <View style={styles.body}>
          <Text style={styles.hint}>Use the microphone on the keyboard to dictate, or type what you said.</Text>
          <TextInput
            style={styles.input}
            multiline
            placeholder="Okay so this is my weeknight garlic butter shrimp."
            placeholderTextColor={colors.muted}
            value={transcript}
            onChangeText={setTranscript}
          />
          <Pressable accessibilityRole="button" onPress={() => void organize()} disabled={busy} style={styles.organize}>
            <Text style={styles.organizeText}>{busy ? "Organizing" : "Organize into recipe"}</Text>
          </Pressable>
          {note ? <Text style={styles.note}>{note}</Text> : null}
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
    mic: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.button, alignItems: "center", justifyContent: "center" },
    title: { fontFamily: fonts.display, fontSize: 22, color: colors.ink },
    copy: { marginTop: 2, color: colors.muted, fontSize: 13 },
    body: { gap: 10, paddingHorizontal: 14, paddingBottom: 14 },
    hint: { color: colors.muted, fontSize: 13 },
    input: { minHeight: 120, borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 12, color: colors.ink, backgroundColor: colors.paper, textAlignVertical: "top" },
    organize: { minHeight: 44, borderRadius: 12, backgroundColor: colors.button, alignItems: "center", justifyContent: "center" },
    organizeText: { color: colors.buttonText, fontWeight: "700" },
    note: { color: colors.ink },
    error: { color: colors.accent },
  });
}
