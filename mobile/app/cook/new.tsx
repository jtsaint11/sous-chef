import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Image } from "expo-image";
import { api, uploadPhoto } from "../../src/api";
import { BackButton, useScreenTop } from "../../src/back-button";
import { fonts, useTheme } from "../../src/theme";
import { Button } from "../../src/ui";

export default function PlateScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  const top = useScreenTop();
  const params = useLocalSearchParams<{ recipe?: string; recipeId?: string }>();
  const slug = Array.isArray(params.recipe) ? params.recipe[0] : params.recipe ?? "";
  const recipeIdParam = Array.isArray(params.recipeId) ? params.recipeId[0] : params.recipeId ?? "";
  const [recipeId, setRecipeId] = useState(recipeIdParam);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [uri, setUri] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function ensureRecipe() {
    if (recipeId) return recipeId;
    if (!slug) throw new Error("Choose the recipe you cooked.");
    const data = await api<{ recipe: { id: string; title: string } }>(`/api/mobile/recipes/${slug}`);
    setRecipeId(data.recipe.id);
    setTitle(data.recipe.title);
    return data.recipe.id;
  }

  async function pick() {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 });
    if (!result.canceled && result.assets[0]?.uri) setUri(result.assets[0].uri);
  }

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const id = await ensureRecipe();
      if (!uri) throw new Error("Add a photo of what you cooked.");
      const photoUrl = await uploadPhoto(uri);
      const result = await api<{ id: string }>("/api/mobile/posts", {
        method: "POST",
        body: JSON.stringify({ recipeId: id, photoUrl, media: [{ url: photoUrl }], notes }),
      });
      await api("/api/mobile/weekly-plan/cooked", {
        method: "POST",
        body: JSON.stringify({ recipeId: id, source: "plate" }),
      }).catch(() => undefined);
      router.replace(result.id ? `/` : "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not post that dish.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      <BackButton />
      <Text style={styles.kicker}>The plate</Text>
      <Text style={styles.title}>I cooked this</Text>
      <Text style={styles.body}>{title || slug ? `Linked to ${title || slug.replace(/-/g, " ")}.` : "A photo of your version, linked back to the recipe."}</Text>
      <Pressable style={styles.photo} onPress={() => void pick()}>
        {uri ? <Image source={{ uri }} style={styles.photoImage} contentFit="cover" /> : <Text style={styles.photoLabel}>Add a photo</Text>}
      </Pressable>
      <TextInput
        style={styles.notes}
        placeholder="What did you tweak?"
        placeholderTextColor={colors.muted}
        value={notes}
        onChangeText={setNotes}
        multiline
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label={busy ? "Sharing" : "Share the plate"} tone="accent" onPress={() => void submit()} />
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.paper },
    content: { padding: 16, paddingBottom: 40, gap: 12 },
    kicker: { color: colors.accent, fontSize: 11, fontWeight: "700", letterSpacing: 1.4, textTransform: "uppercase" },
    title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink },
    body: { color: colors.muted, fontSize: 15 },
    photo: { height: 220, borderRadius: 18, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center", overflow: "hidden" },
    photoImage: { width: "100%", height: "100%" },
    photoLabel: { color: colors.ink, fontWeight: "600" },
    notes: { minHeight: 96, borderRadius: 14, backgroundColor: colors.chip, padding: 12, color: colors.ink, textAlignVertical: "top" },
    error: { color: colors.accent },
  });
}
