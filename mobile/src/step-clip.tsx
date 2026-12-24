import * as ImagePicker from "expo-image-picker";
import { useVideoPlayer, VideoView } from "expo-video";
import { Play, Volume2, VolumeX } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { mediaUrl, uploadVideo } from "./api";
import { colors } from "./theme";
import { RecipeThumb } from "./thumb";

export function StepClipField({
  videoUrl,
  onChange,
}: {
  videoUrl: string;
  onChange: (videoUrl: string) => void;
}) {
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function attach() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError("Photo library access is needed to add a clip.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["videos"], quality: 0.8 });
    if (result.canceled || !result.assets[0]) return;
    setBusy(true);
    setError("");
    try {
      const url = await uploadVideo(result.assets[0].uri, setProgress);
      onChange(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload that clip.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.wrap}>
      {videoUrl ? <RecipeThumb uri={videoUrl} video style={styles.preview} /> : null}
      <View style={styles.row}>
        <Pressable onPress={() => void attach()} disabled={busy} style={styles.row}>
          <Play size={16} color={colors.accent} />
          <Text style={styles.action}>{busy ? `Uploading ${progress}%` : videoUrl ? "Replace clip" : "Add clip"}</Text>
        </Pressable>
        {videoUrl ? (
          <Pressable onPress={() => onChange("")}>
            <Text style={styles.action}>Remove clip</Text>
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

export function StepClipPreload({ videoUrl }: { videoUrl: string }) {
  useVideoPlayer(mediaUrl(videoUrl));
  return null;
}

export function StepClipPlayer({ videoUrl, cook = false }: { videoUrl: string; cook?: boolean }) {
  const player = useVideoPlayer(mediaUrl(videoUrl), (instance) => {
    instance.loop = cook;
    instance.muted = true;
  });
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(!cook);

  useEffect(() => {
    player.muted = muted;
  }, [muted, player]);

  useEffect(() => {
    if (!cook) return;
    player.play();
    setPaused(false);
  }, [cook, player, videoUrl]);

  return (
    <View style={styles.player}>
      <Pressable
        onPress={() => {
          if (!cook) return;
          if (paused) player.play();
          else player.pause();
          setPaused((value) => !value);
        }}
      >
        <VideoView player={player} style={cook ? styles.cook : styles.inline} contentFit="cover" nativeControls={!cook} />
      </Pressable>
      {cook ? (
        <Pressable style={styles.mute} onPress={() => setMuted((value) => !value)}>
          {muted ? <VolumeX size={16} color="#fff" /> : <Volume2 size={16} color="#fff" />}
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  preview: { width: "100%", aspectRatio: 16 / 9, backgroundColor: colors.chip },
  row: { flexDirection: "row", gap: 14 },
  action: { color: colors.accent, fontWeight: "600" },
  error: { color: colors.accent },
  player: { marginTop: 10 },
  inline: { width: "100%", aspectRatio: 16 / 9, backgroundColor: "#000" },
  cook: { width: "100%", height: 240, backgroundColor: "#000" },
  mute: { position: "absolute", right: 10, bottom: 10, backgroundColor: "rgba(0,0,0,0.55)", paddingHorizontal: 10, paddingVertical: 6 },
  muteText: { color: "#fff", fontWeight: "600" },
});
