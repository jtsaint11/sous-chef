import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { api, uploadPhoto, uploadVideo } from "../../src/api";
import { useScreenTop } from "../../src/back-button";
import type { BiteTrayData } from "../../src/bites";
import { useSession } from "../../src/session";
import { useLightStatusBar, useTheme, fonts } from "../../src/theme";
import { MediaEditor, emptyMobileEdits, type MobileEdits } from "../../src/media-editor";
import { ENABLE_BITES } from "../../src/flags";

export default function NewBiteScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  const top = useScreenTop();
  const { user } = useSession();
  if (!ENABLE_BITES) {
    router.replace("/");
    return null;
  }
  useLightStatusBar();
  const [uri, setUri] = useState("");
  const [kind, setKind] = useState<"image" | "video">("image");
  const [caption, setCaption] = useState("");
  const [recipeSlug, setRecipeSlug] = useState("");
  const [recipes, setRecipes] = useState<{ slug: string; title: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [edits, setEdits] = useState<MobileEdits>(emptyMobileEdits);

  useEffect(() => {
    if (!user) return;
    api<BiteTrayData>("/api/mobile/bites")
      .then((data) => setRecipes(data.myRecipes ?? []))
      .catch(() => undefined);
  }, [user]);

  async function pick(fromCamera: boolean) {
    const permission = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError(fromCamera ? "Camera access is needed to take a Bite." : "Photo library access is needed to add a Bite.");
      return;
    }
    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images", "videos"], quality: 0.8, videoMaxDuration: 30 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images", "videos"], quality: 0.8 });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setUri(asset.uri);
    setKind(asset.type === "video" ? "video" : "image");
    setError("");
    setEdits(emptyMobileEdits());
  }

  async function share() {
    if (!uri) return;
    setBusy(true);
    setError("");
    try {
      const mediaUrl = kind === "video" ? await uploadVideo(uri, undefined, edits) : await uploadPhoto(uri, edits);
      await api("/api/mobile/bites", { method: "POST", body: JSON.stringify({ mediaUrl, caption, recipeSlug: recipeSlug || undefined }) });
      router.back();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not share that Bite.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[styles.page, { paddingTop: top }]}>
      <StatusBar style="light" />
      <View style={styles.top}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.link}>Close</Text>
        </Pressable>
        <Text style={styles.title}>New Bite</Text>
        <View style={{ width: 48 }} />
      </View>
      <View style={styles.preview}>
        {uri && kind === "video" ? <BitePreview uri={uri} /> : null}
        {uri && kind === "image" ? <Image source={{ uri }} style={styles.media} contentFit="cover" /> : null}
        {uri ? (
          <Pressable style={styles.edit} onPress={() => setEditing(true)}>
            <Text style={styles.choiceText}>Edit</Text>
          </Pressable>
        ) : null}
        {!uri ? (
          <View style={styles.choices}>
            <Pressable style={styles.choice} onPress={() => void pick(false)}>
              <Text style={styles.choiceText}>Choose from library</Text>
            </Pressable>
            <Pressable style={styles.choice} onPress={() => void pick(true)}>
              <Text style={styles.choiceText}>Take a photo or video</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
      <TextInput
        value={caption}
        onChangeText={setCaption}
        maxLength={140}
        placeholder="Add a caption"
        placeholderTextColor="#a89888"
        style={styles.input}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recipes}>
        <Pressable onPress={() => setRecipeSlug("")} style={[styles.pill, !recipeSlug && styles.pillOn]}>
          <Text style={[styles.pillText, !recipeSlug && styles.pillTextOn]}>No recipe</Text>
        </Pressable>
        {recipes.map((recipe) => (
          <Pressable key={recipe.slug} onPress={() => setRecipeSlug(recipe.slug)} style={[styles.pill, recipeSlug === recipe.slug && styles.pillOn]}>
            <Text style={[styles.pillText, recipeSlug === recipe.slug && styles.pillTextOn]} numberOfLines={1}>
              {recipe.title}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable style={[styles.share, (!uri || busy) && styles.shareOff]} disabled={!uri || busy} onPress={() => void share()}>
        <Text style={styles.shareText}>{busy ? "Sharing" : "Share Bite"}</Text>
      </Pressable>
      {editing && uri ? (
        <MediaEditor
          uri={uri}
          kind={kind}
          onCancel={() => setEditing(false)}
          onDone={(next) => {
            setEdits(next);
            setEditing(false);
          }}
        />
      ) : null}
    </View>
  );
}

function BitePreview({ uri }: { uri: string }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = true;
    instance.muted = true;
    instance.play();
  });
  return <VideoView player={player} style={styles.media} contentFit="cover" nativeControls={false} />;
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  page: { flex: 1, backgroundColor: "#121110", paddingHorizontal: 16, paddingBottom: 24 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  link: { color: "#f6efe6", fontWeight: "600" },
  title: { color: "#f6efe6", fontFamily: fonts.display, fontSize: 20 },
  preview: { flex: 1, backgroundColor: "#000", overflow: "hidden" },
  media: { width: "100%", height: "100%" },
  choices: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  choice: { borderWidth: 1, borderColor: "rgba(246,239,230,0.35)", paddingHorizontal: 16, paddingVertical: 12 },
  choiceText: { color: "#f6efe6", fontWeight: "600" },
  input: { marginTop: 12, borderWidth: 1, borderColor: "rgba(246,239,230,0.25)", color: "#f6efe6", paddingHorizontal: 12, paddingVertical: 10 },
  recipes: { gap: 8, paddingVertical: 12 },
  pill: { borderWidth: 1, borderColor: "rgba(246,239,230,0.25)", paddingHorizontal: 12, paddingVertical: 8, maxWidth: 180 },
  pillOn: { backgroundColor: "#f6efe6" },
  pillText: { color: "#f6efe6", fontSize: 13 },
  pillTextOn: { color: "#1C1917" },
  error: { color: "#f0b4a0", marginBottom: 8 },
  edit: { position: "absolute", right: 12, top: 12, backgroundColor: "#f6f3ee", paddingHorizontal: 12, paddingVertical: 8 },
  share: { backgroundColor: "#D9531E", alignItems: "center", paddingVertical: 14 },
  shareOff: { opacity: 0.45 },
  shareText: { color: "#fff", fontWeight: "700" },
  });
}
