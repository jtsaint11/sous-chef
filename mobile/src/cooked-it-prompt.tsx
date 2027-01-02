import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Camera } from "lucide-react-native";
import { api } from "./api";
import { fonts, useTheme } from "./theme";
import { Button } from "./ui";

export function CookedItPrompt({
  recipeId,
  slug,
  title,
  dinnerId,
  tone = "page",
  onPrivate,
}: {
  recipeId: string;
  slug: string;
  title: string;
  dinnerId?: string;
  tone?: "page" | "cook";
  onPrivate?: () => void;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors, tone === "cook");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function markPrivate() {
    setBusy(true);
    setError("");
    try {
      await api("/api/mobile/weekly-plan/cooked", {
        method: "POST",
        body: JSON.stringify({ recipeId, dinnerId, mealId: dinnerId, source: "private" }),
      });
      setDone(true);
      onPrivate?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that cook.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <View style={styles.card}>
        <Text style={styles.kicker}>Logged privately</Text>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.body}>This cook stays in your kitchen. No plate was posted.</Text>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.kicker}>You cooked it</Text>
      <Text style={styles.title}>Keep this one quiet, or share the plate.</Text>
      <Text style={styles.body}>Marking it cooked is private by default. A photo is optional.</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={{ marginTop: 16, gap: 10 }}>
        <Button label={busy ? "Saving" : "Mark cooked privately"} tone="accent" onPress={() => void markPrivate()} />
        <Pressable style={styles.share} onPress={() => router.push(`/cook/new?recipe=${encodeURIComponent(slug)}&recipeId=${encodeURIComponent(recipeId)}`)}>
          <Camera size={16} color={tone === "cook" ? "#f6efe6" : colors.ink} />
          <Text style={styles.shareText}>Share a photo plate</Text>
        </Pressable>
      </View>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"], cook: boolean) {
  return StyleSheet.create({
    card: {
      borderWidth: 1,
      borderColor: cook ? "rgba(255,255,255,0.15)" : colors.line,
      backgroundColor: cook ? "#1c1917" : colors.card,
      borderRadius: 22,
      padding: 18,
    },
    kicker: { color: cook ? "#E65F29" : colors.accent, fontSize: 11, fontWeight: "700", letterSpacing: 1.4, textTransform: "uppercase" },
    title: { marginTop: 8, fontFamily: fonts.display, fontSize: 28, color: cook ? "#f6efe6" : colors.ink, lineHeight: 32 },
    body: { marginTop: 8, color: cook ? "#cbbbaa" : colors.muted, fontSize: 14, lineHeight: 20 },
    error: { marginTop: 8, color: colors.accent },
    share: {
      minHeight: 48,
      borderRadius: 999,
      backgroundColor: cook ? "rgba(255,255,255,0.1)" : colors.chip,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 8,
    },
    shareText: { color: cook ? "#f6efe6" : colors.ink, fontWeight: "600" },
  });
}
