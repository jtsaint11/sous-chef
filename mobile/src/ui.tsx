import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { mediaUrl } from "./api";
import { colors, fonts } from "./theme";
import type { Slide } from "./types";

export function Wordmark() {
  return (
    <View style={styles.wordmark}>
      <Image source={require("../assets/icon.png")} style={styles.mark} />
      <Text style={styles.word}>Sous Chef</Text>
    </View>
  );
}

export function Avatar({ name, uri, size = 36 }: { name: string; uri?: string; size?: number }) {
  if (uri) {
    return <Image source={{ uri: mediaUrl(uri) }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  }
  return (
    <View style={[styles.fallback, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={styles.letter}>{name.trim().charAt(0).toUpperCase() || "C"}</Text>
    </View>
  );
}

export function SlideView({ slide, active }: { slide: Slide; active: boolean }) {
  if (slide.kind === "video") return <VideoSlide uri={mediaUrl(slide.url)} active={active} />;
  return <Image source={{ uri: mediaUrl(slide.url) }} style={styles.slide} contentFit="cover" />;
}

function VideoSlide({ uri, active }: { uri: string; active: boolean }) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = true;
    instance.muted = true;
  });
  useEffect(() => {
    if (active) player.play();
    else player.pause();
  }, [active, player]);
  return <VideoView player={player} style={styles.slide} contentFit="cover" nativeControls={false} />;
}

export function Button({ label, onPress, tone = "ink" }: { label: string; onPress: () => void; tone?: "ink" | "ghost" | "accent" }) {
  return (
    <Pressable onPress={onPress} style={[styles.button, tone === "ghost" && styles.ghost, tone === "accent" && styles.accent]}>
      <Text style={[styles.buttonText, tone === "ghost" && styles.ghostText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wordmark: { flexDirection: "row", alignItems: "center", gap: 8 },
  mark: { width: 28, height: 28 },
  word: { fontFamily: fonts.display, fontSize: 22, color: colors.ink },
  fallback: { backgroundColor: "#3d342c", alignItems: "center", justifyContent: "center" },
  letter: { color: colors.white, fontFamily: fonts.display, fontSize: 16 },
  slide: { width: "100%", aspectRatio: 4 / 5, backgroundColor: colors.chip },
  button: { backgroundColor: colors.ink, paddingHorizontal: 16, paddingVertical: 12, alignItems: "center" },
  ghost: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  accent: { backgroundColor: colors.accent },
  buttonText: { color: colors.white, fontWeight: "600" },
  ghostText: { color: colors.ink },
});
