import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { Volume2, VolumeX } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { mediaUrl } from "./api";
import { setFeedMuted, useFeedMuted } from "./feed-sound";
import { useTheme, fonts } from "./theme";
import type { Slide } from "./types";

const chefHatPath =
  "M50 1.2C57.2 1.2 62.6 5.4 64.6 12.2C70.4 10.2 77.6 13.4 80.6 20.2C88.2 18.2 97.4 24.6 98.6 34.6C99.6 43.2 94.2 51.2 86.4 55.4C83.2 63.6 81.2 74.2 80.6 85.6C71.2 83.8 61 82.8 50 82.6C39 82.8 28.8 83.8 19.4 85.6C18.8 74.2 16.8 63.6 13.6 55.4C5.8 51.2 0.4 43.2 1.4 34.6C2.6 24.6 11.8 18.2 19.4 20.2C22.4 13.4 29.6 10.2 35.4 12.2C37.4 5.4 42.8 1.2 50 1.2ZM18.8 90.4C28.6 88.4 39 87.4 50 87.2C61 87.4 71.4 88.4 81.2 90.4L81.6 101.6C81.6 102.6 80.6 103.2 79.4 103.2H20.6C19.4 103.2 18.4 102.6 18.4 101.6Z";

export function ChefHatMark({ size = 28 }: { size?: number }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <Svg width={size} height={size * 1.04} viewBox="0 0 100 104">
      <Path fill={colors.accent} d={chefHatPath} />
    </Svg>
  );
}

export function Wordmark({ mark = 28, textSize = 20 }: { mark?: number; textSize?: number }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  // Newsreader leaves descender space under the baseline. "Sous Chef" has no
  // descenders, so nudge the letters down until their baseline meets the hat rim.
  const baselineDrop = Math.round(textSize * 0.28);
  return (
    <View style={styles.wordmark}>
      <ChefHatMark size={mark} />
      <Text style={[styles.word, { fontSize: textSize, lineHeight: textSize, transform: [{ translateY: baselineDrop }] }]}>Sous Chef</Text>
    </View>
  );
}

const CHEF_HAT = "M20 24C19 18 21 12 25 11C24.5 6 29 4 32 6.5C35 4 39.5 6 39 11C43 12 45 18 44 24Z";
const CHEF_BAND = "M21 23.2h22a1.7 1.7 0 0 1 0 3.4h-22a1.7 1.7 0 0 1 0-3.4z";
const CHEF_HEAD = "M32 41.9a6.4 6.4 0 1 0 0-12.8 6.4 6.4 0 0 0 0 12.8z";
const CHEF_SHOULDERS = "M17 56c1.8-7.4 6.8-10.6 15-10.6s13.2 3.2 15 10.6z";

export function Avatar({ uri, size = 36 }: { name: string; uri?: string; size?: number }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  if (uri) {
    return <Image source={{ uri: mediaUrl(uri) }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  }
  return (
    <View style={[styles.fallback, { width: size, height: size, borderRadius: size / 2 }]}>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Path d={CHEF_HAT} fill={colors.muted} />
        <Path d={CHEF_BAND} fill={colors.muted} />
        <Path d={CHEF_HEAD} fill={colors.muted} />
        <Path d={CHEF_SHOULDERS} fill={colors.muted} />
      </Svg>
    </View>
  );
}

export function SlideView({ slide, active, sound = false }: { slide: Slide; active: boolean; sound?: boolean }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  if (slide.kind === "video") {
    const poster = slide.url.startsWith("/api/media/") ? mediaUrl(`${slide.url}/poster`) : "";
    return <VideoSlide uri={mediaUrl(slide.url)} poster={poster} active={active} sound={sound} />;
  }
  return <Image source={{ uri: mediaUrl(slide.url) }} style={styles.slide} contentFit="cover" />;
}

function VideoSlide({ uri, poster, active, sound }: { uri: string; poster: string; active: boolean; sound: boolean }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const muted = useFeedMuted();
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = true;
    instance.muted = true;
  });
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    player.muted = sound ? muted : true;
  }, [muted, player, sound]);
  useEffect(() => {
    if (active) player.play();
    else player.pause();
  }, [active, player]);
  useEffect(() => {
    const status = player.addListener("statusChange", ({ status: next }) => {
      if (next !== "readyToPlay") setPlaying(false);
    });
    const play = player.addListener("playingChange", ({ isPlaying }) => {
      setPlaying(isPlaying);
    });
    return () => {
      status.remove();
      play.remove();
    };
  }, [player]);
  return (
    <View style={styles.slide}>
      <VideoView player={player} style={styles.slide} contentFit="cover" nativeControls={false} />
      {playing || !poster ? null : <Image source={{ uri: poster }} style={[styles.slide, styles.poster]} contentFit="cover" />}
    </View>
  );
}

export function FeedMuteButton() {
  const muted = useFeedMuted();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={muted ? "Unmute" : "Mute"}
      onPress={() => setFeedMuted(!muted)}
      style={muteStyles.pill}
    >
      {muted ? <VolumeX size={16} color="#FFFFFF" /> : <Volume2 size={16} color="#FFFFFF" />}
    </Pressable>
  );
}

const muteStyles = StyleSheet.create({
  pill: {
    position: "absolute",
    right: 12,
    bottom: 12,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.55)",
  },
});

export function Button({ label, onPress, tone = "ink" }: { label: string; onPress: () => void; tone?: "ink" | "ghost" | "accent" }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <Pressable onPress={onPress} style={[styles.button, tone === "ghost" && styles.ghost, tone === "accent" && styles.accent]}>
      <Text style={[styles.buttonText, tone === "ghost" && styles.ghostText]}>{label}</Text>
    </Pressable>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  wordmark: { flexDirection: "row", alignItems: "flex-end", gap: 6 },
  word: { fontFamily: fonts.display, fontSize: 20, color: colors.ink, letterSpacing: -0.6, includeFontPadding: false },
  fallback: { backgroundColor: colors.chip, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  slide: { width: "100%", aspectRatio: 4 / 5, backgroundColor: colors.chip },
  poster: { position: "absolute", left: 0, right: 0, top: 0 },
  button: { backgroundColor: colors.button, paddingHorizontal: 16, paddingVertical: 12, alignItems: "center" },
  ghost: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  accent: { backgroundColor: colors.accent },
  buttonText: { color: colors.buttonText, fontWeight: "600" },
  ghostText: { color: colors.ink },
  });
}
