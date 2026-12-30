import { Image } from "expo-image";
import { Crop, X } from "lucide-react-native";
import { useEffect, useRef } from "react";
import { PanResponder, Pressable, StyleSheet, Text, View } from "react-native";
import { mediaPath, mediaUrl, posterUrl } from "./api";
import { clampFocal, DEFAULT_FOCAL, imagePosition } from "./focal";
import { useTheme } from "./theme";

function overflowFrom(boxW: number, boxH: number, mediaW: number, mediaH: number) {
  if (boxW <= 0 || boxH <= 0 || mediaW <= 0 || mediaH <= 0) return { x: 0, y: 0 };
  const scale = Math.max(boxW / mediaW, boxH / mediaH);
  return { x: Math.max(0, mediaW * scale - boxW), y: Math.max(0, mediaH * scale - boxH) };
}

function clipPoster(url: string) {
  if (mediaPath(url).startsWith("/api/media/")) return posterUrl(url) || mediaUrl(url);
  return mediaUrl(url);
}

export function StepFrameControl({
  url,
  kind,
  focalX,
  focalY,
  onChange,
  onRemove,
  onDragActive,
}: {
  url: string;
  kind: "image" | "video";
  focalX: number;
  focalY: number;
  onChange: (next: { focalX: number; focalY: number }) => void;
  onRemove?: () => void;
  onDragActive?: (active: boolean) => void;
}) {
  const { colors } = useTheme();
  const box = useRef({ w: 0, h: 0 });
  const media = useRef({ w: 16, h: 9 });
  const live = useRef({ focalX, focalY, onChange, onDragActive });
  live.current = { focalX, focalY, onChange, onDragActive };
  const start = useRef({ focalX: 50, focalY: 50 });
  const x = clampFocal(focalX);
  const y = clampFocal(focalY);
  const centered = x === DEFAULT_FOCAL && y === DEFAULT_FOCAL;
  const preview = kind === "video" ? clipPoster(url) : mediaUrl(url);

  function endDrag() {
    live.current.onDragActive?.(false);
  }

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: () => {
        start.current = { focalX: live.current.focalX, focalY: live.current.focalY };
        live.current.onDragActive?.(true);
      },
      onPanResponderMove: (_, gesture) => {
        const room = overflowFrom(box.current.w, box.current.h, media.current.w, media.current.h);
        const spanX = room.x > 0 ? room.x : Math.max(48, box.current.w * 0.35);
        const spanY = room.y > 0 ? room.y : Math.max(48, box.current.h * 0.35);
        const nextX = start.current.focalX - (gesture.dx / spanX) * 100;
        const nextY = start.current.focalY - (gesture.dy / spanY) * 100;
        live.current.onChange({ focalX: clampFocal(nextX), focalY: clampFocal(nextY) });
      },
      onPanResponderRelease: endDrag,
      onPanResponderTerminate: endDrag,
    }),
  ).current;

  useEffect(() => {
    media.current = { w: 16, h: 9 };
  }, [url]);

  return (
    <View style={{ gap: 8 }}>
      <View style={styles.head}>
        <View style={styles.hint}>
          <Crop size={14} color={colors.muted} />
          <Text style={[styles.hintText, { color: colors.muted }]}>Drag to choose what shows in the recipe</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          disabled={centered}
          onPress={() => onChange({ focalX: DEFAULT_FOCAL, focalY: DEFAULT_FOCAL })}
          style={[styles.reset, { backgroundColor: colors.chip, borderColor: colors.line, opacity: centered ? 0.42 : 1 }]}
        >
          <Text style={[styles.resetText, { color: colors.ink }]}>Reset</Text>
        </Pressable>
      </View>
      <View
        onLayout={(event) => {
          box.current = { w: event.nativeEvent.layout.width, h: event.nativeEvent.layout.height };
        }}
        style={styles.frame}
      >
        <View {...pan.panHandlers} style={StyleSheet.absoluteFill}>
          <Image
            source={{ uri: preview }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            contentPosition={imagePosition(x, y)}
            onLoad={(event) => {
              if (event.source.width && event.source.height) {
                media.current = { w: event.source.width, h: event.source.height };
              }
            }}
          />
        </View>
        <View pointerEvents="none" style={styles.badge}>
          <Text style={styles.badgeText}>Recipe window</Text>
        </View>
        {onRemove ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Remove clip"
            onPress={onRemove}
            style={styles.remove}
          >
            <X size={18} color="#fff" />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  hint: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  hintText: { flex: 1, fontSize: 12, fontWeight: "600" },
  reset: { minHeight: 40, borderRadius: 999, borderWidth: 1, paddingHorizontal: 14, alignItems: "center", justifyContent: "center" },
  resetText: { fontWeight: "700", fontSize: 13 },
  frame: { width: "100%", height: 252, borderRadius: 16, overflow: "hidden", backgroundColor: "#1c1917" },
  badge: { position: "absolute", left: 10, top: 10, borderRadius: 999, backgroundColor: "rgba(0,0,0,0.55)", paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  remove: { position: "absolute", right: 10, top: 10, zIndex: 4, width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,0.6)" },
});
