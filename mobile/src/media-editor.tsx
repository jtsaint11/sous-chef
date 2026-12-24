import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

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
  const tabs = kind === "video" ? ["Trim", "Crop", "Filters", "Adjust", "Cover"] : ["Filters", "Adjust", "Crop"];
  const aspects = kind === "video" ? ["original", "3:4", "4:5", "9:16", "1:1"] : ["original", "3:4", "4:5", "1:1", "16:9"];

  function patch(next: Partial<MobileEdits>) {
    setEdits((current) => ({ ...current, ...next }));
  }

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onCancel}>
      <View style={styles.page}>
        <View style={styles.top}>
          <Pressable onPress={onCancel}><Text style={styles.link}>Cancel</Text></Pressable>
          <Text style={styles.title}>Edit</Text>
          <Pressable onPress={() => onDone(edits)}><Text style={styles.done}>Done</Text></Pressable>
        </View>
        <View style={styles.stage}>
          {kind === "video" ? <VideoPreview uri={uri} edits={edits} /> : (
            <Image
              source={{ uri }}
              style={[styles.media, { transform: [{ rotate: `${edits.rotate}deg` }, { scale: edits.zoom }, { scaleX: edits.flipH ? -1 : 1 }] }]}
              contentFit={edits.fit === "fit" ? "contain" : "cover"}
            />
          )}
          <View pointerEvents="none" style={[styles.tint, tintStyle(edits)]} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {tabs.map((item) => (
            <Pressable key={item} onPress={() => setTab(item)} style={[styles.tab, tab === item && styles.tabOn]}>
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
              <Stepper label="Intensity" value={edits.filterIntensity} onChange={(filterIntensity) => patch({ filterIntensity })} />
            </>
          ) : null}
          {tab === "Adjust" ? (
            <>
              <Stepper label="Brightness" value={edits.brightness} min={-50} onChange={(brightness) => patch({ brightness })} />
              <Stepper label="Contrast" value={edits.contrast} min={-50} onChange={(contrast) => patch({ contrast })} />
              <Stepper label="Saturation" value={edits.saturation} min={-50} onChange={(saturation) => patch({ saturation })} />
              <Stepper label="Warmth" value={edits.warmth} min={-50} onChange={(warmth) => patch({ warmth })} />
              {kind === "image" ? <Stepper label="Vignette" value={edits.vignette} onChange={(vignette) => patch({ vignette })} /> : null}
              <Pressable onPress={() => setEdits(emptyMobileEdits())}><Text style={styles.done}>Reset</Text></Pressable>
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
              <Stepper label="Zoom" value={Math.round(edits.zoom * 100)} min={100} max={300} step={10} onChange={(zoom) => patch({ zoom: zoom / 100 })} />
              <View style={styles.row}>
                <Pressable style={styles.chip} onPress={() => patch({ rotate: (((edits.rotate + 90) % 360) as MobileEdits["rotate"]) })}><Text style={styles.chipText}>Rotate 90</Text></Pressable>
                {kind === "image" ? (
                  <Pressable style={styles.chip} onPress={() => patch({ flipH: !edits.flipH })}><Text style={styles.chipText}>Flip</Text></Pressable>
                ) : (
                  <Pressable style={styles.chip} onPress={() => patch({ fit: edits.fit === "fill" ? "fit" : "fill" })}><Text style={styles.chipText}>{edits.fit === "fill" ? "Fill" : "Fit"}</Text></Pressable>
                )}
                <Pressable style={styles.chip} onPress={() => patch({ offsetX: Math.max(-1, edits.offsetX - 0.2) })}><Text style={styles.chipText}>Left</Text></Pressable>
                <Pressable style={styles.chip} onPress={() => patch({ offsetX: Math.min(1, edits.offsetX + 0.2) })}><Text style={styles.chipText}>Right</Text></Pressable>
              </View>
            </>
          ) : null}
          {tab === "Trim" ? (
            <>
              <Stepper label="Start" value={Math.round(edits.trimStart * 10)} max={600} onChange={(value) => patch({ trimStart: value / 10 })} />
              <Stepper label="End" value={Math.round(edits.trimEnd * 10)} max={600} onChange={(value) => patch({ trimEnd: value / 10 })} />
              <Text style={styles.meta}>{edits.trimEnd > edits.trimStart ? `${(edits.trimEnd - edits.trimStart).toFixed(1)}s selected` : "Full clip"}</Text>
            </>
          ) : null}
          {tab === "Cover" ? (
            <>
              <Pressable style={styles.chip} onPress={() => patch({ muted: !edits.muted })}><Text style={styles.chipText}>{edits.muted ? "Keep audio" : "Mute"}</Text></Pressable>
              <Stepper label="Cover frame" value={Math.round(edits.coverSec * 10)} max={600} onChange={(value) => patch({ coverSec: value / 10 })} />
            </>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

function VideoPreview({ uri, edits }: { uri: string; edits: MobileEdits }) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = true;
    instance.muted = edits.muted;
    instance.play();
  });
  return <VideoView player={player} style={[styles.media, { transform: [{ rotate: `${edits.rotate}deg` }, { scale: edits.zoom }] }]} contentFit={edits.fit === "fit" ? "contain" : "cover"} nativeControls={false} />;
}

function Stepper({ label, value, min = 0, max = 100, step = 5, onChange }: { label: string; value: number; min?: number; max?: number; step?: number; onChange: (value: number) => void }) {
  return (
    <View style={styles.stepper}>
      <Text style={styles.meta}>{label} {value}</Text>
      <View style={styles.row}>
        <Pressable style={styles.chip} onPress={() => onChange(Math.max(min, value - step))}><Text style={styles.chipText}>Less</Text></Pressable>
        <Pressable style={styles.chip} onPress={() => onChange(Math.min(max, value + step))}><Text style={styles.chipText}>More</Text></Pressable>
      </View>
    </View>
  );
}

function tintStyle(edits: MobileEdits) {
  const warm = edits.warmth + (edits.filter === "warm" || edits.filter === "golden" ? 20 : 0);
  const dark = edits.brightness < 0 || edits.filter === "bistro" ? 0.18 : 0;
  return {
    backgroundColor: edits.filter === "bw" ? "rgba(20,20,20,0.35)" : warm > 8 ? "rgba(230,120,40,0.16)" : "transparent",
    opacity: Math.max(0.2, edits.filterIntensity / 100),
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
  tabs: { gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  tab: { backgroundColor: "#252220", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  tabOn: { backgroundColor: "#f6f3ee" },
  tabText: { color: "#f6f3ee", fontWeight: "700" },
  tabTextOn: { color: "#121110" },
  panel: { maxHeight: 220, paddingHorizontal: 16 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { backgroundColor: "#252220", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  chipOn: { backgroundColor: "#e65f29" },
  chipText: { color: "#f6f3ee", fontWeight: "600" },
  stepper: { gap: 6 },
  meta: { color: "#a8a097" },
});
