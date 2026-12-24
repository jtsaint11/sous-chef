import * as ImagePicker from "expo-image-picker";
import { useVideoPlayer, VideoView } from "expo-video";
import { Play, Volume2, VolumeX } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { mediaUrl, uploadPhoto, uploadVideo } from "./api";
import { colors } from "./theme";
import { RecipeThumb } from "./thumb";
import type { StepClip } from "./types";

export function StepClipField({
  clips,
  onChange,
}: {
  clips: { url: string; kind: "image" | "video" }[];
  onChange: (clips: { url: string; kind: "image" | "video" }[]) => void;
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
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images", "videos"], quality: 0.8 });
    if (result.canceled || !result.assets[0]) return;
    setBusy(true);
    setError("");
    try {
      const asset = result.assets[0];
      if (asset.type === "video") {
        const url = await uploadVideo(asset.uri, setProgress);
        onChange([...clips, { url, kind: "video" }]);
      } else {
        const url = await uploadPhoto(asset.uri);
        onChange([...clips, { url, kind: "image" }]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload that photo or clip.");
    } finally {
      setBusy(false);
    }
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= clips.length) return;
    const next = clips.slice();
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onChange(next);
  }

  return (
    <View style={styles.wrap}>
      {clips.map((clip, index) => (
        <View key={`${clip.url}-${index}`} style={styles.clip}>
          <RecipeThumb uri={clip.url} video={clip.kind === "video"} style={styles.preview} />
          <View style={styles.row}>
            <Pressable onPress={() => move(index, -1)}><Text style={styles.action}>Earlier</Text></Pressable>
            <Pressable onPress={() => move(index, 1)}><Text style={styles.action}>Later</Text></Pressable>
            <Pressable onPress={() => onChange(clips.filter((_, item) => item !== index))}><Text style={styles.action}>Remove clip</Text></Pressable>
          </View>
        </View>
      ))}
      <Pressable onPress={() => void attach()} disabled={busy || clips.length >= 8} style={styles.row}>
        <Play size={16} color={colors.accent} />
        <Text style={styles.action}>{busy ? `Uploading ${progress}%` : "Add photo or clip"}</Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

export function StepClipPreload({ videoUrl }: { videoUrl: string }) {
  useVideoPlayer(mediaUrl(videoUrl));
  return null;
}

export function StepClipStrip({ clips }: { clips: StepClip[] }) {
  if (!clips.length) return null;
  if (clips.length === 1) return <StepMediaView clip={clips[0]} />;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
      {clips.map((clip, index) => (
        <View key={`${clip.videoUrl}-${index}`} style={styles.stripItem}>
          <StepMediaView clip={clip} />
        </View>
      ))}
    </ScrollView>
  );
}

function StepMediaView({ clip, cook = false }: { clip: StepClip; cook?: boolean }) {
  if (clip.kind === "image") {
    return <RecipeThumb uri={clip.videoUrl} style={cook ? styles.cook : styles.inline} />;
  }
  return <StepClipPlayer videoUrl={clip.videoUrl} cook={cook} />;
}

export function StepClipReel({ clips, nextUrl }: { clips: StepClip[]; nextUrl?: string }) {
  const [index, setIndex] = useState(0);
  const clip = clips[index] ?? clips[0];
  const upcoming = clips[index + 1];
  if (!clip) return null;
  return (
    <View>
      {clip.kind === "image" ? (
        <StepMediaView clip={clip} cook />
      ) : (
        <StepClipPlayer
          videoUrl={clip.videoUrl}
          cook
          loop={clips.length === 1}
          onEnded={() => setIndex((value) => (clips.length === 1 ? 0 : (value + 1) % clips.length))}
        />
      )}
      {upcoming?.kind !== "image" && (upcoming?.videoUrl || nextUrl) ? <StepClipPreload videoUrl={upcoming?.videoUrl ?? nextUrl!} /> : null}
      {clips.length > 1 ? (
        <View style={styles.dots}>
          {clips.map((item, itemIndex) => (
            <Pressable
              key={`${item.videoUrl}-${itemIndex}`}
              accessibilityLabel={item.kind === "image" ? `Show photo ${itemIndex + 1}` : `Play clip ${itemIndex + 1}`}
              onPress={() => setIndex(itemIndex)}
              style={[styles.dot, itemIndex === index && styles.dotOn]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function StepClipPlayer({
  videoUrl,
  cook = false,
  loop = cook,
  onEnded,
}: {
  videoUrl: string;
  cook?: boolean;
  loop?: boolean;
  onEnded?: () => void;
}) {
  const player = useVideoPlayer(mediaUrl(videoUrl), (instance) => {
    instance.loop = loop;
    instance.muted = true;
  });
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(!cook);
  const ended = useRef(onEnded);
  ended.current = onEnded;

  useEffect(() => {
    player.loop = loop;
    player.muted = muted;
  }, [loop, muted, player]);

  useEffect(() => {
    if (!cook) return;
    player.play();
    setPaused(false);
  }, [cook, player, videoUrl]);

  useEffect(() => {
    if (!cook || loop) return;
    const sub = player.addListener("playToEnd", () => ended.current?.());
    return () => sub.remove();
  }, [cook, loop, player]);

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
  wrap: { gap: 8 },
  clip: { gap: 6 },
  preview: { width: "100%", aspectRatio: 16 / 9, backgroundColor: colors.chip },
  row: { flexDirection: "row", gap: 14, alignItems: "center" },
  action: { color: colors.accent, fontWeight: "600" },
  error: { color: colors.accent },
  player: { marginTop: 10 },
  inline: { width: "100%", aspectRatio: 16 / 9, backgroundColor: "#000" },
  cook: { width: "100%", height: 240, backgroundColor: "#000" },
  mute: { position: "absolute", right: 10, bottom: 10, backgroundColor: "rgba(0,0,0,0.55)", paddingHorizontal: 10, paddingVertical: 6 },
  strip: { gap: 10, paddingVertical: 8 },
  stripItem: { width: 280 },
  dots: { flexDirection: "row", gap: 6, marginTop: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.35)" },
  dotOn: { width: 18, backgroundColor: "#fff" },
});
