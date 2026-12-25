import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useVideoPlayer, VideoView } from "expo-video";
import { Play, Volume2, VolumeX } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { mediaPath, mediaUrl, posterUrl as mediaPosterUrl, uploadPhoto, uploadVideo } from "./api";
import { useTheme } from "./theme";
import { RecipeThumb } from "./thumb";
import type { StepClip } from "./types";
import { MediaEditor, MediaReview, emptyMobileEdits, type MobileEdits } from "./media-editor";
import { cachedClipUri, prefetchClip } from "./video-cache";

function clipPoster(videoUrl: string, posterUrl?: string | null) {
  if (posterUrl) return mediaUrl(posterUrl);
  if (mediaPath(videoUrl).startsWith("/api/media/")) return mediaPosterUrl(videoUrl);
  return "";
}

export function StepClipField({
  clips,
  onChange,
}: {
  clips: { url: string; kind: "image" | "video" }[];
  onChange: (clips: { url: string; kind: "image" | "video" }[]) => void;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [review, setReview] = useState<{ uri: string; kind: "image" | "video" } | null>(null);
  const [editing, setEditing] = useState<{ uri: string; kind: "image" | "video" } | null>(null);

  async function attach() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError("Photo library access is needed to add a clip.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images", "videos"], quality: 0.8 });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setReview({ uri: asset.uri, kind: asset.type === "video" ? "video" : "image" });
  }

  async function uploadEdited(edits: MobileEdits) {
    const current = editing ?? review;
    if (!current) return;
    setEditing(null);
    setReview(null);
    setBusy(true);
    setError("");
    try {
      if (current.kind === "video") {
        const url = await uploadVideo(current.uri, setProgress, edits);
        onChange([...clips, { url, kind: "video" }]);
      } else {
        const url = await uploadPhoto(current.uri, edits);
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
      {review && !editing ? <MediaReview uri={review.uri} kind={review.kind} onCancel={() => setReview(null)} onEdit={() => setEditing(review)} onUse={() => void uploadEdited(emptyMobileEdits())} /> : null}
      {editing ? <MediaEditor uri={editing.uri} kind={editing.kind} onCancel={() => setEditing(null)} onDone={(edits) => void uploadEdited(edits)} /> : null}
    </View>
  );
}

export function StepClipPreload({ videoUrl }: { videoUrl: string }) {
  useEffect(() => {
    void prefetchClip(videoUrl);
  }, [videoUrl]);
  return null;
}

export function StepClipStrip({ clips }: { clips: StepClip[] }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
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
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  if (clip.kind === "image") {
    return <RecipeThumb uri={clip.videoUrl} style={cook ? styles.cook : styles.inline} />;
  }
  return <StepClipPlayer videoUrl={clip.videoUrl} posterUrl={clip.posterUrl} cook={cook} />;
}

export function StepClipReel({ clips, nextUrl }: { clips: StepClip[]; nextUrl?: string }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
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
          posterUrl={clip.posterUrl}
          cook
          loop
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
  posterUrl,
  cook = false,
  loop = cook,
  onEnded,
}: {
  videoUrl: string;
  posterUrl?: string | null;
  cook?: boolean;
  loop?: boolean;
  onEnded?: () => void;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const remote = mediaUrl(videoUrl);
  const [source, setSource] = useState<string | null>(null);
  const poster = clipPoster(videoUrl, posterUrl);

  useEffect(() => {
    let live = true;
    setSource(null);
    void (async () => {
      const local = await cachedClipUri(videoUrl);
      if (!live) return;
      setSource(local ?? remote);
      if (!local) void prefetchClip(videoUrl);
    })();
    return () => {
      live = false;
    };
  }, [remote, videoUrl]);

  if (!source) {
    return (
      <View style={styles.player}>
        <View style={cook ? styles.cook : styles.inline}>
          {poster ? <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        </View>
      </View>
    );
  }

  return <ReadyClipPlayer key={source} source={source} poster={poster} cook={cook} loop={loop} onEnded={onEnded} />;
}

function ReadyClipPlayer({
  source,
  poster,
  cook,
  loop,
  onEnded,
}: {
  source: string;
  poster: string;
  cook: boolean;
  loop: boolean;
  onEnded?: () => void;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const player = useVideoPlayer(source, (instance) => {
    instance.loop = loop;
    instance.muted = true;
  });
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(!cook);
  const [ready, setReady] = useState(false);
  const ended = useRef(onEnded);
  ended.current = onEnded;

  useEffect(() => {
    player.loop = loop;
    player.muted = muted;
  }, [loop, muted, player]);

  useEffect(() => {
    if (!cook || paused) return;
    player.play();
  }, [cook, paused, player, source]);

  useEffect(() => {
    const status = player.addListener("statusChange", ({ status: next }) => {
      if (next !== "readyToPlay") return;
      setReady(true);
      if (cook && !paused) player.play();
    });
    const end = player.addListener("playToEnd", () => {
      if (loop) {
        player.replay();
        player.play();
        return;
      }
      ended.current?.();
    });
    return () => {
      status.remove();
      end.remove();
    };
  }, [cook, loop, paused, player]);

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
        <View style={cook ? styles.cook : styles.inline}>
          {poster && !ready ? <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
          <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={!cook} />
        </View>
      </Pressable>
      {cook ? (
        <Pressable style={styles.mute} onPress={() => setMuted((value) => !value)}>
          {muted ? <VolumeX size={16} color="#fff" /> : <Volume2 size={16} color="#fff" />}
        </Pressable>
      ) : null}
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  wrap: { gap: 8 },
  clip: { gap: 6 },
  preview: { width: "100%", aspectRatio: 16 / 9, backgroundColor: colors.chip },
  row: { flexDirection: "row", gap: 14, alignItems: "center" },
  action: { color: colors.accent, fontWeight: "600" },
  error: { color: colors.accent },
  player: { marginTop: 10 },
  inline: { width: "100%", aspectRatio: 16 / 9, backgroundColor: colors.chip, overflow: "hidden" },
  cook: { width: "100%", height: 240, backgroundColor: "#1c1917", overflow: "hidden" },
  mute: { position: "absolute", right: 10, bottom: 10, backgroundColor: "rgba(0,0,0,0.55)", paddingHorizontal: 10, paddingVertical: 6 },
  strip: { gap: 10, paddingVertical: 8 },
  stripItem: { width: 280 },
  dots: { flexDirection: "row", gap: 6, marginTop: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.35)" },
  dotOn: { width: 18, backgroundColor: "#fff" },
  });
}
