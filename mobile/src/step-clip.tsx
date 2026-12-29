import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { createVideoPlayer, useVideoPlayer, VideoView } from "expo-video";
import { Pause, Play, Volume2, VolumeX, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { mediaPath, mediaUrl, posterUrl as mediaPosterUrl, uploadPhoto, uploadVideo } from "./api";
import { useTheme } from "./theme";
import { RecipeThumb } from "./thumb";
import type { StepClip } from "./types";
import { MediaEditor, MediaReview, emptyMobileEdits, type MobileEdits } from "./media-editor";
import { cachedClipUri, prefetchClip } from "./video-cache";
import { claimPlayer, preparePlayer, registerPlayer } from "./video-player";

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

function clipDurationLabel(seconds: number) {
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${rest.toString().padStart(2, "0")}`;
}

function useClipDuration(videoUrl: string, enabled: boolean) {
  const [label, setLabel] = useState("");
  useEffect(() => {
    if (!enabled || !videoUrl) return;
    const remote = mediaUrl(videoUrl);
    if (!remote) return;
    const player = createVideoPlayer(remote.startsWith("file:") ? remote : { uri: remote, useCaching: true });
    const apply = () => {
      if (player.duration > 0) setLabel(clipDurationLabel(player.duration));
    };
    apply();
    const status = player.addListener("statusChange", ({ status: next }) => {
      if (next === "readyToPlay") apply();
    });
    return () => {
      status.remove();
      player.release();
    };
  }, [enabled, videoUrl]);
  return label;
}

export function StepClipStrip({ clips }: { clips: StepClip[] }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const clip = clips[0];
  const duration = useClipDuration(clip?.videoUrl ?? "", clip?.kind !== "image");
  if (!clip) return null;
  const active = clips[index] ?? clip;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={clip.kind === "image" ? "View step photo" : "Play step clip"}
        onPress={() => {
          setIndex(0);
          setOpen(true);
        }}
        style={styles.thumb}
      >
        <RecipeThumb uri={clip.kind === "image" ? clip.videoUrl : clip.posterUrl || clip.videoUrl} video={clip.kind !== "image"} style={styles.thumbMedia} />
        {clip.kind !== "image" ? (
          <>
            <View pointerEvents="none" style={styles.thumbPlayWrap}>
              <View style={styles.thumbPlay}>
                <Play size={16} color="#1c1917" fill="#1c1917" />
              </View>
            </View>
            {duration ? (
              <View pointerEvents="none" style={styles.durationPill}>
                <Text style={styles.durationText}>{duration}</Text>
              </View>
            ) : null}
          </>
        ) : null}
        {clips.length > 1 ? (
          <View pointerEvents="none" style={styles.countPill}>
            <Text style={styles.durationText}>{clips.length}</Text>
          </View>
        ) : null}
      </Pressable>
      <Modal visible={open} animationType="fade" presentationStyle="fullScreen" onRequestClose={() => setOpen(false)}>
        <View style={styles.lightbox}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setOpen(false)} style={styles.closeBtn}>
            <X size={18} color="#fff" />
          </Pressable>
          <View style={styles.lightboxBody}>
            {active.kind === "image" ? (
              <Image source={{ uri: mediaUrl(active.videoUrl) }} style={styles.lightboxPhoto} contentFit="contain" />
            ) : (
              <StepClipPlayer key={active.videoUrl} videoUrl={active.videoUrl} posterUrl={active.posterUrl} autoPlay />
            )}
          </View>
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
      </Modal>
    </>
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
  autoPlay = false,
  onEnded,
}: {
  videoUrl: string;
  posterUrl?: string | null;
  cook?: boolean;
  loop?: boolean;
  autoPlay?: boolean;
  onEnded?: () => void;
}) {
  const remote = mediaUrl(videoUrl);
  const [source, setSource] = useState(remote);
  const poster = clipPoster(videoUrl, posterUrl);
  const locked = useRef(false);

  useEffect(() => {
    let live = true;
    locked.current = autoPlay;
    setSource(remote);
    void (async () => {
      const local = await cachedClipUri(videoUrl);
      if (!live) return;
      if (local && !locked.current) setSource(local);
      else void prefetchClip(videoUrl);
    })();
    return () => {
      live = false;
    };
  }, [autoPlay, remote, videoUrl]);

  return (
    <ReadyClipPlayer
      key={source}
      source={source}
      poster={poster}
      cook={cook}
      loop={loop}
      autoPlay={autoPlay}
      onEnded={onEnded}
      onEngage={() => {
        locked.current = true;
      }}
    />
  );
}

function ReadyClipPlayer({
  source,
  poster,
  cook,
  loop,
  autoPlay = false,
  onEnded,
  onEngage,
}: {
  source: string;
  poster: string;
  cook: boolean;
  loop: boolean;
  autoPlay?: boolean;
  onEnded?: () => void;
  onEngage?: () => void;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const player = useVideoPlayer(source.startsWith("file:") ? source : { uri: source, useCaching: true }, (instance) => {
    preparePlayer(instance, loop, cook && !autoPlay);
  });
  const [muted, setMuted] = useState(cook && !autoPlay);
  const [playing, setPlaying] = useState(false);
  const [framed, setFramed] = useState(false);
  const [ratio, setRatio] = useState(cook ? 16 / 9 : 16 / 9);
  const pendingPlay = useRef(false);
  const holdPause = useRef(false);
  const ended = useRef(onEnded);
  ended.current = onEnded;
  const engage = useRef(onEngage);
  engage.current = onEngage;

  useEffect(() => registerPlayer(player), [player]);

  useEffect(() => {
    player.loop = loop;
    player.muted = muted;
  }, [loop, muted, player]);

  useEffect(() => {
    if (!cook) return;
    holdPause.current = false;
    claimPlayer(player);
    player.play();
  }, [cook, player, source]);

  useEffect(() => {
    if (!autoPlay || cook) return;
    playNow();
  }, [autoPlay, cook, player, source]);

  useEffect(() => {
    const applyRatio = () => {
      const size = player.videoTrack?.size;
      if (size?.width && size?.height) setRatio(size.width / size.height);
    };
    applyRatio();
    const status = player.addListener("statusChange", ({ status: next }) => {
      if (next !== "readyToPlay") return;
      applyRatio();
      if ((((cook || autoPlay) && !holdPause.current) || pendingPlay.current) && !player.playing) {
        claimPlayer(player);
        player.play();
      }
    });
    const track = player.addListener("videoTrackChange", () => applyRatio());
    const playingChange = player.addListener("playingChange", ({ isPlaying }) => {
      setPlaying(isPlaying);
      if (isPlaying) pendingPlay.current = false;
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
      track.remove();
      playingChange.remove();
      end.remove();
    };
  }, [autoPlay, cook, loop, player]);

  function playNow() {
    engage.current?.();
    pendingPlay.current = true;
    holdPause.current = false;
    claimPlayer(player);
    player.muted = muted;
    player.play();
  }

  function togglePlay() {
    engage.current?.();
    if (player.playing) {
      pendingPlay.current = false;
      holdPause.current = true;
      player.pause();
      setPlaying(false);
      return;
    }
    playNow();
  }

  return (
    <View style={styles.player}>
      <View style={[cook ? styles.cook : styles.inline, { aspectRatio: ratio, alignSelf: "center", width: cook ? undefined : "100%", height: cook ? 280 : undefined }]}>
        {poster && !framed ? <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} contentFit="contain" pointerEvents="none" /> : null}
        <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false} onFirstFrameRender={() => setFramed(true)} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={playing ? "Pause clip" : "Play clip"}
          onPress={togglePlay}
          style={StyleSheet.absoluteFill}
        >
          {!playing ? (
            <View style={styles.playWrap}>
              <View style={styles.playBtn}>
                <Play size={26} color="#fff" fill="#fff" />
              </View>
            </View>
          ) : null}
        </Pressable>
      </View>
      <View style={styles.controls}>
        <Pressable accessibilityRole="button" accessibilityLabel={playing ? "Pause clip" : "Play clip"} onPress={togglePlay} style={styles.ctrl}>
          {playing ? <Pause size={16} color="#fff" /> : <Play size={16} color="#fff" fill="#fff" />}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={muted ? "Unmute clip" : "Mute clip"}
          onPress={() => setMuted((value) => !value)}
          style={styles.ctrl}
        >
          {muted ? <VolumeX size={16} color="#fff" /> : <Volume2 size={16} color="#fff" />}
        </Pressable>
      </View>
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
  inline: { width: "100%", maxHeight: 520, backgroundColor: "#1c1917", overflow: "hidden" },
  cook: { maxWidth: "100%", maxHeight: 280, backgroundColor: "#1c1917", overflow: "hidden" },
  playWrap: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.2)" },
  playBtn: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.6)" },
  controls: { position: "absolute", right: 10, bottom: 10, flexDirection: "row", gap: 8 },
  ctrl: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.55)" },
  strip: { gap: 10, paddingVertical: 8 },
  stripItem: { width: 280 },
  thumb: { width: 104, height: 138, borderRadius: 18, overflow: "hidden", backgroundColor: "#1c1917" },
  thumbMedia: { width: "100%", height: "100%" },
  thumbPlayWrap: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  thumbPlay: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.82)" },
  durationPill: { position: "absolute", left: 6, bottom: 6, borderRadius: 999, backgroundColor: "rgba(0,0,0,0.55)", paddingHorizontal: 6, paddingVertical: 2 },
  durationText: { color: "#fff", fontSize: 10, fontWeight: "700" },
  countPill: { position: "absolute", right: 6, top: 6, minWidth: 18, borderRadius: 999, backgroundColor: "rgba(0,0,0,0.55)", paddingHorizontal: 6, paddingVertical: 2, alignItems: "center" },
  lightbox: { flex: 1, backgroundColor: "#0c0b0a", paddingTop: 54, paddingHorizontal: 16, paddingBottom: 28 },
  closeBtn: { alignSelf: "flex-end", width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.12)" },
  lightboxBody: { flex: 1, justifyContent: "center" },
  lightboxPhoto: { width: "100%", height: "80%", backgroundColor: "transparent" },
  dots: { flexDirection: "row", gap: 6, marginTop: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.35)" },
  dotOn: { width: 18, backgroundColor: "#fff" },
  });
}
