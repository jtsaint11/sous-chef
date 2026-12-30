import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useVideoPlayer, VideoView } from "expo-video";
import { ArrowDown, ArrowUp, Image as ImageIcon, Maximize2, Minimize2, Pause, Play, Trash2, Volume2, VolumeX, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { mediaPath, mediaUrl, posterUrl as mediaPosterUrl, uploadPhoto, uploadVideo } from "./api";
import { useTheme } from "./theme";
import { RecipeThumb } from "./thumb";
import type { StepClip } from "./types";
import { MediaEditor, MediaReview, emptyMobileEdits, type MobileEdits } from "./media-editor";
import { cachedClipDuration, cachedClipUri, prefetchClip } from "./video-cache";
import { claimPlayer, preparePlayer, registerPlayer } from "./video-player";
import { StepFrameControl } from "./step-frame";
import { FramedCover } from "./framed-video";
import { imagePosition } from "./focal";

function clipPoster(videoUrl: string, posterUrl?: string | null) {
  if (posterUrl) return mediaUrl(posterUrl);
  if (mediaPath(videoUrl).startsWith("/api/media/")) return mediaPosterUrl(videoUrl);
  return "";
}

export function StepClipField({
  clips,
  onChange,
}: {
  clips: { url: string; kind: "image" | "video"; focalX?: number; focalY?: number }[];
  onChange: (clips: { url: string; kind: "image" | "video"; focalX?: number; focalY?: number }[]) => void;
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
        const url = await uploadVideo(current.uri, setProgress, edits, "step");
        onChange([...clips, { url, kind: "video", focalX: 50, focalY: 50 }]);
      } else {
        const url = await uploadPhoto(current.uri, edits);
        onChange([...clips, { url, kind: "image", focalX: 50, focalY: 50 }]);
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
          <StepFrameControl
            url={clip.url}
            kind={clip.kind}
            focalX={clip.focalX ?? 50}
            focalY={clip.focalY ?? 50}
            onChange={(next) => onChange(clips.map((item, itemIndex) => (itemIndex === index ? { ...item, ...next } : item)))}
          />
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" onPress={() => move(index, -1)} style={[styles.actionBtn, { backgroundColor: colors.chip, borderColor: colors.line }]}>
              <ArrowUp size={16} color={colors.ink} />
              <Text style={[styles.actionText, { color: colors.ink }]}>Earlier</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => move(index, 1)} style={[styles.actionBtn, { backgroundColor: colors.chip, borderColor: colors.line }]}>
              <ArrowDown size={16} color={colors.ink} />
              <Text style={[styles.actionText, { color: colors.ink }]}>Later</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => onChange(clips.filter((_, item) => item !== index))} style={[styles.actionBtn, styles.actionDanger]}>
              <Trash2 size={16} color="#9F1D16" />
              <Text style={styles.actionDangerText}>Remove clip</Text>
            </Pressable>
          </View>
        </View>
      ))}
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" onPress={() => void attach()} disabled={busy || clips.length >= 8} style={[styles.actionBtn, { backgroundColor: colors.chip, borderColor: colors.line, opacity: busy || clips.length >= 8 ? 0.45 : 1 }]}>
          <ImageIcon size={16} color={colors.ink} />
          <Text style={[styles.actionText, { color: colors.ink }]}>Add photo</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => void attach()} disabled={busy || clips.length >= 8} style={[styles.actionBtn, { backgroundColor: colors.chip, borderColor: colors.line, opacity: busy || clips.length >= 8 ? 0.45 : 1 }]}>
          <Play size={16} color={colors.ink} />
          <Text style={[styles.actionText, { color: colors.ink }]}>{busy ? `Uploading ${progress}%` : "Add clip"}</Text>
        </Pressable>
      </View>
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

const durationCache = new Map<string, string>();
let durationChain = Promise.resolve();

function probeClipDuration(videoUrl: string) {
  const cached = durationCache.get(videoUrl);
  if (cached) return Promise.resolve(cached);
  const task = durationChain.then(async () => {
    const known = durationCache.get(videoUrl);
    if (known) return known;
    const seconds = await cachedClipDuration(videoUrl);
    const label = seconds > 0 ? clipDurationLabel(seconds) : "";
    if (label) durationCache.set(videoUrl, label);
    return label;
  });
  durationChain = task.then(() => undefined, () => undefined);
  return task;
}

function useClipDuration(videoUrl: string, enabled: boolean) {
  const [label, setLabel] = useState(() => durationCache.get(videoUrl) ?? "");
  useEffect(() => {
    if (!enabled || !videoUrl) return;
    let live = true;
    void probeClipDuration(videoUrl).then((next) => {
      if (live && next) setLabel(next);
    });
    return () => {
      live = false;
    };
  }, [enabled, videoUrl]);
  return label;
}

export function StepClipStrip({ clips }: { clips: StepClip[] }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  if (!clips.length) return null;
  return (
    <View style={styles.strip}>
      {clips.map((clip, index) => (
        <StepMediaView key={`${clip.videoUrl}-${index}`} clip={clip} compact />
      ))}
    </View>
  );
}

function StepMediaView({ clip, cook = false, compact = false }: { clip: StepClip; cook?: boolean; compact?: boolean }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [open, setOpen] = useState(false);
  if (clip.kind === "image") {
    if (!compact) {
      return cook ? (
        <Image source={{ uri: mediaUrl(clip.videoUrl) }} style={styles.cook} contentFit="cover" contentPosition={imagePosition(clip.focalX, clip.focalY)} />
      ) : (
        <RecipeThumb uri={clip.videoUrl} style={styles.inline} />
      );
    }
    return (
      <>
        <Pressable accessibilityRole="button" accessibilityLabel="View step photo" onPress={() => setOpen(true)} style={styles.compact}>
          <Image source={{ uri: mediaUrl(clip.videoUrl) }} style={styles.compactMedia} contentFit="cover" contentPosition={imagePosition(clip.focalX, clip.focalY)} />
        </Pressable>
        <Modal visible={open} animationType="fade" presentationStyle="fullScreen" onRequestClose={() => setOpen(false)}>
          <View style={styles.lightbox}>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setOpen(false)} style={styles.closeBtn}>
              <X size={18} color="#fff" />
            </Pressable>
            <View style={styles.lightboxBody}>
              <Image source={{ uri: mediaUrl(clip.videoUrl) }} style={styles.lightboxPhoto} contentFit="contain" />
            </View>
          </View>
        </Modal>
      </>
    );
  }
  return <StepClipPlayer videoUrl={clip.videoUrl} posterUrl={clip.posterUrl} cook={cook} compact={compact} focalX={clip.focalX} focalY={clip.focalY} />;
}

function CompactClipPoster({
  videoUrl,
  posterUrl,
  focalX,
  focalY,
  onPlay,
  onExpand,
}: {
  videoUrl: string;
  posterUrl?: string | null;
  focalX?: number;
  focalY?: number;
  onPlay: () => void;
  onExpand: () => void;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const poster = clipPoster(videoUrl, posterUrl);
  const duration = useClipDuration(videoUrl, true);
  useEffect(() => {
    void prefetchClip(videoUrl);
  }, [videoUrl]);
  return (
    <View style={styles.compactWrap}>
      <View style={styles.compact}>
        {poster ? (
          <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={imagePosition(focalX, focalY)} pointerEvents="none" />
        ) : (
          <RecipeThumb uri={videoUrl} video focalX={focalX} focalY={focalY} style={StyleSheet.absoluteFill} />
        )}
        <Pressable accessibilityRole="button" accessibilityLabel="Play clip" onPress={onPlay} style={StyleSheet.absoluteFill}>
          <View style={styles.playWrap}>
            <View style={styles.playBtnLight}>
              <Play size={26} color="#1c1917" fill="#1c1917" />
            </View>
          </View>
        </Pressable>
        {duration ? (
          <View pointerEvents="none" style={styles.durationPill}>
            <Play size={10} color="#fff" fill="#fff" />
            <Text style={styles.durationText}>{duration}</Text>
          </View>
        ) : null}
        <Pressable accessibilityRole="button" accessibilityLabel="Expand clip" onPress={onExpand} style={styles.expandBtn}>
          <Maximize2 size={15} color="#fff" />
        </Pressable>
        <View style={styles.controls}>
          <Pressable accessibilityRole="button" accessibilityLabel="Play clip" onPress={onPlay} style={styles.ctrl}>
            <Play size={16} color="#fff" fill="#fff" />
          </Pressable>
          <View style={styles.ctrl}>
            <VolumeX size={16} color="#fff" />
          </View>
        </View>
      </View>
    </View>
  );
}

export function StepClipReel({ clips, nextUrl }: { clips: StepClip[]; nextUrl?: string }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [index, setIndex] = useState(0);
  const clip = clips[index] ?? clips[0];
  const upcoming = clips[index + 1];
  if (!clip) return null;
  return (
    <View style={styles.cookReel}>
      {clip.kind === "image" ? (
        <StepMediaView clip={clip} cook />
      ) : (
        <StepClipPlayer
          videoUrl={clip.videoUrl}
          posterUrl={clip.posterUrl}
          cook
          loop
          focalX={clip.focalX}
          focalY={clip.focalY}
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
  compact = false,
  loop = cook,
  autoPlay = false,
  startExpanded = false,
  focalX = 50,
  focalY = 50,
  onEnded,
}: {
  videoUrl: string;
  posterUrl?: string | null;
  cook?: boolean;
  compact?: boolean;
  loop?: boolean;
  autoPlay?: boolean;
  startExpanded?: boolean;
  focalX?: number;
  focalY?: number;
  onEnded?: () => void;
}) {
  const remote = mediaUrl(videoUrl);
  const [source, setSource] = useState("");
  const poster = clipPoster(videoUrl, posterUrl);
  const locked = useRef(false);
  const [armed, setArmed] = useState(!compact || cook || autoPlay);
  const [expandOnStart, setExpandOnStart] = useState(startExpanded);

  useEffect(() => {
    let live = true;
    locked.current = armed;
    void (async () => {
      const local = await cachedClipUri(videoUrl);
      if (!live) return;
      if (local) setSource(local);
      else {
        setSource(remote);
        void prefetchClip(videoUrl);
      }
    })();
    return () => {
      live = false;
    };
  }, [armed, remote, videoUrl]);

  async function arm(expand = false) {
    locked.current = true;
    const local = await cachedClipUri(videoUrl);
    setSource(local || remote);
    setExpandOnStart(expand);
    setArmed(true);
  }

  if (compact && !armed) {
    return <CompactClipPoster videoUrl={videoUrl} posterUrl={posterUrl} focalX={focalX} focalY={focalY} onPlay={() => void arm(false)} onExpand={() => void arm(true)} />;
  }

  if (!source) {
    return (
      <View style={compact ? { width: "100%" } : undefined}>
        <View style={compact ? { width: "100%", height: 252, borderRadius: 16, overflow: "hidden", backgroundColor: "#1c1917" } : { width: "100%", minHeight: cook ? 280 : 180, backgroundColor: "#1c1917" }}>
          {poster ? <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} contentFit={compact || cook ? "cover" : "contain"} contentPosition={compact || cook ? imagePosition(focalX, focalY) : "center"} /> : null}
        </View>
      </View>
    );
  }

  return (
    <ReadyClipPlayer
      key={source}
      source={source}
      poster={poster}
      cook={cook}
      compact={compact}
      loop={loop}
      autoPlay={autoPlay || (compact && armed)}
      startExpanded={expandOnStart}
      focalX={focalX}
      focalY={focalY}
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
  compact,
  loop,
  autoPlay = false,
  startExpanded = false,
  focalX = 50,
  focalY = 50,
  onEnded,
  onEngage,
}: {
  source: string;
  poster: string;
  cook: boolean;
  compact: boolean;
  loop: boolean;
  autoPlay?: boolean;
  startExpanded?: boolean;
  focalX?: number;
  focalY?: number;
  onEnded?: () => void;
  onEngage?: () => void;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const player = useVideoPlayer(source.startsWith("file:") ? source : { uri: source, useCaching: true }, (instance) => {
    preparePlayer(instance, loop, cook);
  });
  const [muted, setMuted] = useState(cook);
  const [playing, setPlaying] = useState(false);
  const [framed, setFramed] = useState(false);
  const [expanded, setExpanded] = useState(startExpanded);
  const [duration, setDuration] = useState("");
  const [ratio, setRatio] = useState(16 / 9);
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
    if (!cook && !autoPlay) return;
    holdPause.current = false;
    pendingPlay.current = true;
    claimPlayer(player);
    player.play();
  }, [autoPlay, cook, player, source]);

  useEffect(() => {
    const applyMeta = () => {
      const size = player.videoTrack?.size;
      if (size?.width && size?.height) setRatio(size.width / size.height);
      if (player.duration > 0) setDuration(clipDurationLabel(player.duration));
    };
    applyMeta();
    const status = player.addListener("statusChange", ({ status: next }) => {
      if (next !== "readyToPlay") return;
      applyMeta();
      if ((((cook || autoPlay) && !holdPause.current) || pendingPlay.current) && !player.playing) {
        claimPlayer(player);
        player.play();
      }
    });
    const track = player.addListener("videoTrackChange", () => applyMeta());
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

  const frame = (
    <View style={compact && !expanded ? styles.compact : cook ? styles.cook : [styles.inline, { aspectRatio: ratio, alignSelf: "center", width: "100%" }]}>
      {!expanded ? (
        <FramedCover
          player={player}
          poster={poster}
          showPoster={!framed}
          focalX={focalX}
          focalY={focalY}
          framed={compact || cook}
          onFirstFrame={() => setFramed(true)}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: "#1c1917" }]} />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={playing ? "Pause clip" : "Play clip"}
        onPress={togglePlay}
        style={StyleSheet.absoluteFill}
      >
        {!playing ? (
          <View style={styles.playWrap}>
            <View style={compact ? styles.playBtnLight : styles.playBtn}>
              <Play size={26} color={compact ? "#1c1917" : "#fff"} fill={compact ? "#1c1917" : "#fff"} />
            </View>
          </View>
        ) : null}
      </Pressable>
      {compact && duration && !playing ? (
        <View pointerEvents="none" style={styles.durationPill}>
          <Play size={10} color="#fff" fill="#fff" />
          <Text style={styles.durationText}>{duration}</Text>
        </View>
      ) : null}
      {compact ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Expand clip"
          onPress={() => setExpanded(true)}
          style={styles.expandBtn}
        >
          <Maximize2 size={15} color="#fff" />
        </Pressable>
      ) : null}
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

  return (
    <View style={compact ? styles.compactWrap : cook ? styles.cookReel : styles.player}>
      {frame}
      <Modal visible={expanded} animationType="fade" presentationStyle="fullScreen" onRequestClose={() => setExpanded(false)}>
        <View style={styles.lightbox}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => setExpanded(false)} style={styles.closeBtn}>
            <X size={18} color="#fff" />
          </Pressable>
          <View style={styles.lightboxBody}>
            <View style={styles.expandedFrame}>
              {poster && !framed ? <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} contentFit="contain" pointerEvents="none" /> : null}
              {expanded ? (
                <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false} onFirstFrameRender={() => setFramed(true)} />
              ) : null}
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
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Exit full screen"
                onPress={() => setExpanded(false)}
                style={styles.expandBtn}
              >
                <Minimize2 size={15} color="#fff" />
              </Pressable>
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
          </View>
        </View>
      </Modal>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  wrap: { gap: 8 },
  clip: { gap: 6 },
  preview: { width: "100%", aspectRatio: 16 / 9, backgroundColor: colors.chip },
  row: { flexDirection: "row", gap: 14, alignItems: "center" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  actionBtn: { minHeight: 40, borderRadius: 999, borderWidth: 1, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 6 },
  actionText: { fontWeight: "700", fontSize: 13 },
  actionDanger: { backgroundColor: "rgba(180,35,24,0.10)", borderColor: "rgba(180,35,24,0.28)" },
  actionDangerText: { fontWeight: "700", fontSize: 13, color: "#9F1D16" },
  action: { color: colors.accent, fontWeight: "600" },
  error: { color: colors.accent },
  player: { marginTop: 10 },
  compactWrap: { width: "100%" },
  compact: { width: "100%", height: 252, borderRadius: 16, overflow: "hidden", backgroundColor: "#1c1917" },
  compactMedia: { width: "100%", height: "100%" },
  inline: { width: "100%", maxHeight: 520, backgroundColor: "#1c1917", overflow: "hidden" },
  cook: { width: "100%", height: "100%", backgroundColor: "#1c1917", overflow: "hidden" },
  playWrap: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.12)" },
  playBtn: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.6)" },
  playBtnLight: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.86)" },
  controls: { position: "absolute", right: 10, bottom: 10, flexDirection: "row", gap: 8 },
  ctrl: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.55)" },
  expandBtn: { position: "absolute", right: 10, top: 10, width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.45)" },
  durationPill: { position: "absolute", left: 10, bottom: 10, borderRadius: 999, backgroundColor: "rgba(0,0,0,0.55)", paddingHorizontal: 8, paddingVertical: 3, flexDirection: "row", alignItems: "center", gap: 4 },
  durationText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  strip: { gap: 12 },
  cookReel: { width: "100%", height: "100%" },
  lightbox: { flex: 1, backgroundColor: "#0c0b0a", paddingTop: 54, paddingHorizontal: 16, paddingBottom: 28 },
  closeBtn: { alignSelf: "flex-end", width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.12)" },
  lightboxBody: { flex: 1, justifyContent: "center" },
  lightboxPhoto: { width: "100%", height: "80%", backgroundColor: "transparent" },
  expandedFrame: { width: "100%", height: "100%", backgroundColor: "#000", overflow: "hidden" },
  dots: { flexDirection: "row", gap: 6, marginTop: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.35)" },
  dotOn: { width: 18, backgroundColor: "#fff" },
  });
}
