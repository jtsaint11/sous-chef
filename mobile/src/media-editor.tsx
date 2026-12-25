import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { Crop, FlipHorizontal, RotateCw, Scissors, SlidersHorizontal, Sparkles, Volume2, VolumeX } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useLightStatusBar } from "./theme";

export type MobileEdits = {
  aspect: "original" | "3:4" | "4:5" | "1:1" | "16:9" | "9:16";
  zoom: number;
  offsetX: number;
  offsetY: number;
  rotate: 0 | 90 | 180 | 270;
  flipH: boolean;
  fit: "fill" | "fit";
  filter: string;
  filterIntensity: number;
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  vignette: number;
  trimStart: number;
  trimEnd: number;
  muted: boolean;
  coverSec: number;
};

const FILTERS = [
  ["original", "Original"],
  ["warm", "Warm Kitchen"],
  ["crisp", "Crisp"],
  ["golden", "Golden Hour"],
  ["bistro", "Bistro"],
  ["vivid", "Vivid"],
  ["matte", "Matte Film"],
  ["bw", "B&W"],
] as const;

export function emptyMobileEdits(): MobileEdits {
  return {
    aspect: "original",
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    rotate: 0,
    flipH: false,
    fit: "fill",
    filter: "original",
    filterIntensity: 100,
    brightness: 0,
    contrast: 0,
    saturation: 0,
    warmth: 0,
    vignette: 0,
    trimStart: 0,
    trimEnd: 0,
    muted: false,
    coverSec: 0,
  };
}

export function MediaReview({
  uri,
  kind,
  onCancel,
  onEdit,
  onUse,
}: {
  uri: string;
  kind: "image" | "video";
  onCancel: () => void;
  onEdit: () => void;
  onUse: () => void;
}) {
  useLightStatusBar();
  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onCancel}>
      <StatusBar style="light" />
      <View style={styles.page}>
        <View style={styles.top}>
          <Pressable onPress={onCancel}><Text style={styles.link}>Cancel</Text></Pressable>
          <Text style={styles.title}>{kind === "video" ? "Video" : "Photo"}</Text>
          <Pressable onPress={onUse}><Text style={styles.done}>Use</Text></Pressable>
        </View>
        <View style={styles.stage}>
          {kind === "video" ? <VideoPreview uri={uri} edits={emptyMobileEdits()} /> : <Image source={{ uri }} style={styles.media} contentFit="contain" />}
          <Pressable style={styles.edit} onPress={onEdit}><Text style={styles.editText}>Edit</Text></Pressable>
        </View>
      </View>
    </Modal>
  );
}

export function MediaEditor({
  uri,
  kind,
  onCancel,
  onDone,
}: {
  uri: string;
  kind: "image" | "video";
  onCancel: () => void;
  onDone: (edits: MobileEdits) => void;
}) {
  const [edits, setEdits] = useState<MobileEdits>(emptyMobileEdits);
  const [tab, setTab] = useState(kind === "video" ? "Trim" : "Filters");
  const [duration, setDuration] = useState(0);
  const tabs = kind === "video" ? ["Trim", "Crop", "Filters", "Adjust", "Cover"] : ["Filters", "Adjust", "Crop"];
  const aspects = kind === "video" ? ["original", "3:4", "4:5", "9:16", "1:1"] : ["original", "3:4", "4:5", "1:1", "16:9"];
  useLightStatusBar();
  const drag = useRef({ ox: 0, oy: 0 });
  const editsRef = useRef(edits);
  editsRef.current = edits;
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        drag.current = { ox: editsRef.current.offsetX, oy: editsRef.current.offsetY };
      },
      onPanResponderMove: (_, gesture) => {
        setEdits((current) => ({
          ...current,
          offsetX: clamp(drag.current.ox + gesture.dx / 140, -1, 1),
          offsetY: clamp(drag.current.oy + gesture.dy / 140, -1, 1),
        }));
      },
    }),
  ).current;

  function patch(next: Partial<MobileEdits>) {
    setEdits((current) => ({ ...current, ...next }));
  }

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onCancel}>
      <StatusBar style="light" />
      <View style={styles.page}>
        <View style={styles.top}>
          <Pressable onPress={onCancel}><Text style={styles.link}>Cancel</Text></Pressable>
          <Text style={styles.title}>Edit</Text>
          <Pressable onPress={() => onDone(edits)}><Text style={styles.done}>Apply</Text></Pressable>
        </View>
        <View style={styles.stage} {...pan.panHandlers}>
          {kind === "video" ? <VideoPreview uri={uri} edits={edits} onDuration={setDuration} /> : (
            <Image
              source={{ uri }}
              style={[styles.media, { transform: [{ rotate: `${edits.rotate}deg` }, { scale: edits.zoom }, { scaleX: edits.flipH ? -1 : 1 }, { translateX: edits.offsetX * 40 }, { translateY: edits.offsetY * 40 }] }]}
              contentFit={edits.fit === "fit" ? "contain" : "cover"}
            />
          )}
          <View pointerEvents="none" style={[styles.tint, tintStyle(edits)]} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {tabs.map((item) => (
            <Pressable key={item} onPress={() => setTab(item)} style={[styles.tab, tab === item && styles.tabOn]}>
              <TabIcon name={item} active={tab === item} />
              <Text style={[styles.tabText, tab === item && styles.tabTextOn]}>{item}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <ScrollView style={styles.panel} contentContainerStyle={{ gap: 10, paddingBottom: 24 }}>
          {tab === "Filters" ? (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {FILTERS.map(([id, label]) => (
                  <Pressable key={id} onPress={() => patch({ filter: id })} style={[styles.chip, edits.filter === id && styles.chipOn]}>
                    <Text style={styles.chipText}>{label}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Slider label="Intensity" value={edits.filterIntensity} min={0} max={100} onChange={(filterIntensity) => patch({ filterIntensity })} />
            </>
          ) : null}
          {tab === "Adjust" ? (
            <>
              <Slider label="Brightness" value={edits.brightness} min={-50} max={50} onChange={(brightness) => patch({ brightness })} />
              <Slider label="Contrast" value={edits.contrast} min={-50} max={50} onChange={(contrast) => patch({ contrast })} />
              <Slider label="Saturation" value={edits.saturation} min={-50} max={50} onChange={(saturation) => patch({ saturation })} />
              <Slider label="Warmth" value={edits.warmth} min={-50} max={50} onChange={(warmth) => patch({ warmth })} />
              {kind === "image" ? <Slider label="Vignette" value={edits.vignette} min={0} max={100} onChange={(vignette) => patch({ vignette })} /> : null}
              <Pressable onPress={() => patch({ brightness: 0, contrast: 0, saturation: 0, warmth: 0, vignette: 0 })}><Text style={styles.done}>Reset</Text></Pressable>
            </>
          ) : null}
          {tab === "Crop" ? (
            <>
              <View style={styles.row}>
                {aspects.map((aspect) => (
                  <Pressable key={aspect} onPress={() => patch({ aspect: aspect as MobileEdits["aspect"] })} style={[styles.chip, edits.aspect === aspect && styles.chipOn]}>
                    <Text style={styles.chipText}>{aspect === "original" ? "Original" : aspect}</Text>
                  </Pressable>
                ))}
              </View>
              <Slider label="Zoom" value={Math.round(edits.zoom * 100)} min={100} max={300} onChange={(zoom) => patch({ zoom: zoom / 100 })} />
              <View style={styles.row}>
                <Pressable style={styles.chip} onPress={() => patch({ rotate: (((edits.rotate + 90) % 360) as MobileEdits["rotate"]) })}>
                  <RotateCw size={14} color="#f6f3ee" />
                  <Text style={styles.chipText}>Rotate 90</Text>
                </Pressable>
                {kind === "image" ? (
                  <Pressable style={styles.chip} onPress={() => patch({ flipH: !edits.flipH })}>
                    <FlipHorizontal size={14} color="#f6f3ee" />
                    <Text style={styles.chipText}>Flip</Text>
                  </Pressable>
                ) : (
                  <Pressable style={styles.chip} onPress={() => patch({ fit: edits.fit === "fill" ? "fit" : "fill" })}>
                    <Text style={styles.chipText}>{edits.fit === "fill" ? "Fill" : "Fit"}</Text>
                  </Pressable>
                )}
              </View>
              <Text style={styles.meta}>Drag to reframe.</Text>
            </>
          ) : null}
          {tab === "Trim" ? (
            <>
              <View style={styles.trimTrack}>
                <View style={[styles.trimFill, { left: `${duration ? (edits.trimStart / duration) * 100 : 0}%`, width: `${duration ? (((edits.trimEnd || duration) - edits.trimStart) / duration) * 100 : 100}%` }]} />
              </View>
              <Slider label="Start" value={Math.round(edits.trimStart * 10)} min={0} max={Math.max(1, Math.round(duration * 10))} display={`${edits.trimStart.toFixed(1)}s`} onChange={(value) => patch({ trimStart: Math.min(value / 10, (edits.trimEnd || duration) - 0.1) })} />
              <Slider label="End" value={Math.round((edits.trimEnd || duration) * 10)} min={0} max={Math.max(1, Math.round(duration * 10))} display={`${(edits.trimEnd || duration).toFixed(1)}s`} onChange={(value) => patch({ trimEnd: Math.max(value / 10, edits.trimStart + 0.1) })} />
              <Text style={styles.meta}>{edits.trimEnd > edits.trimStart ? `${(edits.trimEnd - edits.trimStart).toFixed(1)}s selected` : duration ? `${duration.toFixed(1)}s clip` : "Full clip"}</Text>
            </>
          ) : null}
          {tab === "Cover" ? (
            <>
              <Pressable style={styles.chip} onPress={() => patch({ muted: !edits.muted })}>
                {edits.muted ? <VolumeX size={14} color="#f6f3ee" /> : <Volume2 size={14} color="#f6f3ee" />}
                <Text style={styles.chipText}>{edits.muted ? "Keep audio" : "Mute"}</Text>
              </Pressable>
              <Slider label="Cover frame" value={Math.round(edits.coverSec * 10)} min={Math.round(edits.trimStart * 10)} max={Math.max(1, Math.round((edits.trimEnd || duration || 1) * 10))} display={`${edits.coverSec.toFixed(1)}s`} onChange={(value) => patch({ coverSec: value / 10 })} />
            </>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

function VideoPreview({ uri, edits, onDuration }: { uri: string; edits: MobileEdits; onDuration?: (duration: number) => void }) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = true;
    instance.muted = edits.muted;
    instance.play();
  });
  useEffect(() => {
    player.muted = edits.muted;
  }, [edits.muted, player]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (player.duration > 0) onDuration?.(player.duration);
      const end = edits.trimEnd > edits.trimStart ? edits.trimEnd : player.duration;
      if (end && player.currentTime >= end - 0.05) player.currentTime = edits.trimStart;
      if (edits.coverSec > 0 && Math.abs(player.currentTime - edits.coverSec) > 0.4 && !player.playing) player.currentTime = edits.coverSec;
    }, 180);
    return () => clearInterval(timer);
  }, [edits.coverSec, edits.trimEnd, edits.trimStart, onDuration, player]);
  return <VideoView player={player} style={[styles.media, { transform: [{ rotate: `${edits.rotate}deg` }, { scale: edits.zoom }, { translateX: edits.offsetX * 40 }, { translateY: edits.offsetY * 40 }] }]} contentFit={edits.fit === "fit" ? "contain" : "cover"} nativeControls={false} />;
}

function Slider({ label, value, min, max, display, onChange }: { label: string; value: number; min: number; max: number; display?: string; onChange: (value: number) => void }) {
  const width = useRef(1);
  const latest = useRef({ min, max, onChange });
  latest.current = { min, max, onChange };
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: (event) => latest.current.onChange(valueFrom(event.nativeEvent.locationX, width.current, latest.current.min, latest.current.max)),
      onPanResponderMove: (event) => latest.current.onChange(valueFrom(event.nativeEvent.locationX, width.current, latest.current.min, latest.current.max)),
    }),
  ).current;
  const ratio = max === min ? 0 : (value - min) / (max - min);
  return (
    <View style={styles.stepper}>
      <Text style={styles.meta}>{label} {display ?? Math.round(value)}</Text>
      <View
        style={styles.slider}
        onLayout={(event) => {
          width.current = event.nativeEvent.layout.width;
        }}
        {...pan.panHandlers}
      >
        <View style={[styles.sliderFill, { width: `${Math.max(0, Math.min(1, ratio)) * 100}%` }]} />
      </View>
    </View>
  );
}

function TabIcon({ name, active }: { name: string; active: boolean }) {
  const color = active ? "#121110" : "#f6f3ee";
  if (name === "Trim") return <Scissors size={14} color={color} />;
  if (name === "Crop") return <Crop size={14} color={color} />;
  if (name === "Adjust") return <SlidersHorizontal size={14} color={color} />;
  if (name === "Cover") return <Volume2 size={14} color={color} />;
  return <Sparkles size={14} color={color} />;
}

function valueFrom(x: number, width: number, min: number, max: number) {
  const ratio = Math.max(0, Math.min(1, x / Math.max(1, width)));
  return Math.round(min + ratio * (max - min));
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function tintStyle(edits: MobileEdits) {
  const warm = edits.warmth + (edits.filter === "warm" || edits.filter === "golden" ? 20 : 0);
  const dark = edits.brightness < 0 || edits.filter === "bistro" ? 0.18 : 0;
  const fade = edits.filter === "bw" ? 0.55 : 0;
  return {
    backgroundColor: edits.filter === "bw" ? `rgba(18,18,18,${0.15 + fade * (edits.filterIntensity / 100)})` : warm > 8 ? "rgba(230,120,40,0.16)" : edits.brightness > 8 ? "rgba(255,255,255,0.12)" : "transparent",
    opacity: Math.max(0.25, edits.filterIntensity / 100),
    borderWidth: edits.vignette > 0 ? 18 : 0,
    borderColor: `rgba(0,0,0,${Math.min(0.55, edits.vignette / 140 + dark)})`,
  };
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#121110", paddingTop: 54 },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingBottom: 10 },
  link: { color: "#f6f3ee", fontWeight: "600" },
  done: { color: "#e65f29", fontWeight: "700" },
  title: { color: "#f6f3ee", fontSize: 18, fontWeight: "600" },
  stage: { flex: 1, backgroundColor: "#000", overflow: "hidden" },
  media: { width: "100%", height: "100%" },
  tint: { ...StyleSheet.absoluteFill },
  edit: { position: "absolute", bottom: 24, alignSelf: "center", backgroundColor: "#f6f3ee", borderRadius: 999, paddingHorizontal: 22, paddingVertical: 10 },
  editText: { color: "#121110", fontWeight: "700" },
  tabs: { gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  tab: { backgroundColor: "#252220", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 6 },
  tabOn: { backgroundColor: "#f6f3ee" },
  tabText: { color: "#f6f3ee", fontWeight: "700" },
  tabTextOn: { color: "#121110" },
  panel: { maxHeight: 240, paddingHorizontal: 16 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { backgroundColor: "#252220", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 6 },
  chipOn: { backgroundColor: "#e65f29" },
  chipText: { color: "#f6f3ee", fontWeight: "600" },
  stepper: { gap: 6 },
  meta: { color: "#a8a097" },
  slider: { height: 28, borderRadius: 999, backgroundColor: "#252220", justifyContent: "center", overflow: "hidden" },
  sliderFill: { height: 28, backgroundColor: "#e65f29" },
  trimTrack: { height: 18, borderRadius: 6, backgroundColor: "#252220", overflow: "hidden" },
  trimFill: { position: "absolute", top: 0, bottom: 0, backgroundColor: "#e65f29" },
});
