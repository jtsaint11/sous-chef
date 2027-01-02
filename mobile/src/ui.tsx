import { Image } from "expo-image";
import { useIsFocused } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import { Volume2, VolumeX } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { mediaUrl, posterUrl } from "./api";
import { setFeedMuted, useFeedMuted } from "./feed-sound";
import { cachedClipUri, prefetchClip } from "./video-cache";
import { claimPlayer, preparePlayer, registerPlayer } from "./video-player";
import { hapticLight } from "./haptics";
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

export function Wordmark({ mark = 28, textSize = 22 }: { mark?: number; textSize?: number }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  // Courgette's p has xMin -142 and yMin -560 in a 2048 em.
  // Padding and line height keep the left stroke, bowl, and descender from clipping.
  const lineHeight = Math.round(textSize * 1.5);
  const padLeft = Math.max(2, Math.ceil(textSize * 0.12));
  const padBottom = Math.max(2, Math.ceil(textSize * 0.16));
  const padRight = Math.max(1, Math.ceil(textSize * 0.06));
  return (
    <View style={styles.wordmark}>
      <ChefHatMark size={mark} />
      <Text
        style={[
          styles.word,
          {
            fontSize: textSize,
            lineHeight,
            paddingLeft: padLeft,
            paddingRight: padRight,
            paddingBottom: padBottom,
          },
        ]}
      >
        passata
      </Text>
    </View>
  );
}

const monolineChef = [
  { d: "M22.2 23.2C18.8 22.3 17.5 19.3 18.7 16.4C19.8 13.7 22.7 12.6 25.3 13.4C26.7 10.6 29.2 9.2 32 9.2C34.8 9.2 37.3 10.6 38.7 13.4C41.3 12.6 44.2 13.7 45.3 16.4C46.5 19.3 45.2 22.3 41.8 23.2", width: 2.35 },
  { d: "M24.2 22.3L22.5 19.8", width: 2 },
  { d: "M28.2 21.3L27.2 17.7", width: 2 },
  { d: "M35.8 21.3L36.8 17.7", width: 2 },
  { d: "M39.8 22.3L41.5 19.8", width: 2 },
  { d: "M22.2 23.2C25.3 21.6 38.7 21.6 41.8 23.2V29.8C38.7 28 25.3 28 22.2 29.8V23.2Z", width: 2.35 },
  { d: "M22.2 29.8C21.8 36.8 26.2 43.2 32 43.2C37.8 43.2 42.2 36.8 41.8 29.8", width: 2.35 },
  { d: "M27.3 42.2V45.4", width: 2.35 },
  { d: "M36.7 42.2V45.4", width: 2.35 },
  { d: "M26.2 44.6C25.3 47.4 27.6 49.4 31.1 49.8C31.1 47.9 30.2 46.8 26.2 44.6Z", width: 2.2 },
  { d: "M37.8 44.6C38.7 47.4 36.4 49.4 32.9 49.8C32.9 47.9 33.8 46.8 37.8 44.6Z", width: 2.2 },
  { d: "M25.5 46.6C19.2 48.2 15.6 51.6 15.2 56.8", width: 2.35 },
  { d: "M38.5 46.6C44.8 48.2 48.4 51.6 48.8 56.8", width: 2.35 },
  { d: "M31.6 49.9C27.2 50.8 25.6 53.2 25.6 57.5", width: 2.2 },
  { d: "M32.4 49.9C35.8 50.7 37.6 52.2 38.6 54.6", width: 2.2 },
] as const;

export function Avatar({ uri, size = 36 }: { name: string; uri?: string; size?: number }) {
  const { scheme } = useTheme();
  if (uri) {
    return <Image source={{ uri: mediaUrl(uri) }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  }
  const dark = scheme === "dark";
  const mark = Math.round(size * 0.89);
  const stroke = dark ? "#F5EFE6" : "#2B2622";
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        backgroundColor: dark ? "#272522" : "#EFE9DF",
        borderWidth: 1,
        borderColor: dark ? "#3C3833" : "#DCD4C6",
      }}
    >
      <Svg width={mark} height={mark} viewBox="0 0 64 64" fill="none">
        {monolineChef.map((item) => (
          <Path
            key={item.d}
            d={item.d}
            fill="none"
            stroke={stroke}
            strokeWidth={item.width}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </Svg>
    </View>
  );
}

export function SlideView({
  slide,
  active,
  warm = active,
  sound = false,
}: {
  slide: Slide;
  active: boolean;
  warm?: boolean;
  sound?: boolean;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  if (slide.kind === "video") {
    const poster = posterUrl(slide.url);
    if (!warm) {
      return poster ? <Image source={{ uri: poster }} style={styles.slide} contentFit="cover" /> : <View style={styles.slide} />;
    }
    return <VideoSlide uri={mediaUrl(slide.url)} poster={poster} active={active} sound={sound} />;
  }
  return <Image source={{ uri: mediaUrl(slide.url) }} style={styles.slide} contentFit="cover" />;
}

function VideoSlide({ uri, poster, active, sound }: { uri: string; poster: string; active: boolean; sound: boolean }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [source, setSource] = useState("");

  useEffect(() => {
    let live = true;
    setSource("");
    void (async () => {
      const local = await cachedClipUri(uri);
      if (!live) return;
      if (local) {
        setSource(local);
        return;
      }
      const downloaded = await prefetchClip(uri);
      if (!live) return;
      setSource(downloaded || uri);
    })();
    return () => {
      live = false;
    };
  }, [uri]);

  if (!source) {
    return poster ? <Image source={{ uri: poster }} style={styles.slide} contentFit="cover" /> : <View style={styles.slide} />;
  }
  return <ReadyVideoSlide key={source} source={source} poster={poster} active={active} sound={sound} />;
}

function ReadyVideoSlide({ source, poster, active, sound }: { source: string; poster: string; active: boolean; sound: boolean }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const muted = useFeedMuted();
  const focused = useIsFocused();
  const playing = active && focused;
  const player = useVideoPlayer(source.startsWith("file:") ? source : { uri: source, useCaching: true }, (instance) => {
    preparePlayer(instance, true);
  });
  const [framed, setFramed] = useState(false);
  const started = useRef(false);
  useEffect(() => registerPlayer(player), [player]);
  useEffect(() => {
    player.muted = sound ? muted : true;
  }, [muted, player, sound]);
  useEffect(() => {
    started.current = false;
    if (playing) {
      claimPlayer(player);
      player.play();
    } else player.pause();
  }, [playing, player]);
  useEffect(() => {
    const status = player.addListener("statusChange", ({ status: next }) => {
      if (next !== "readyToPlay" || !playing || started.current || player.playing) return;
      claimPlayer(player);
      player.play();
    });
    const playingChange = player.addListener("playingChange", ({ isPlaying }) => {
      if (isPlaying) started.current = true;
    });
    return () => {
      status.remove();
      playingChange.remove();
    };
  }, [playing, player]);
  return (
    <View style={styles.slide}>
      <VideoView
        player={player}
        style={styles.slide}
        contentFit="cover"
        nativeControls={false}
        onFirstFrameRender={() => setFramed(true)}
      />
      {framed || !poster ? null : <Image source={{ uri: poster }} style={[styles.slide, styles.poster]} contentFit="cover" />}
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
    <Pressable
      onPress={() => {
        hapticLight();
        onPress();
      }}
      style={({ pressed }) => [styles.button, tone === "ghost" && styles.ghost, tone === "accent" && styles.accent, pressed && styles.pressed]}
    >
      <Text style={[styles.buttonText, tone === "ghost" && styles.ghostText]}>{label}</Text>
    </Pressable>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  wordmark: { flexDirection: "row", alignItems: "center", gap: 4, overflow: "visible" },
  word: {
    fontFamily: fonts.wordmark,
    fontSize: 22,
    color: colors.ink,
    letterSpacing: 0,
    includeFontPadding: true,
    overflow: "visible",
  },
  slide: { width: "100%", aspectRatio: 4 / 5, backgroundColor: colors.chip },
  poster: { position: "absolute", left: 0, right: 0, top: 0 },
  button: { backgroundColor: colors.button, paddingHorizontal: 16, paddingVertical: 12, alignItems: "center", borderRadius: 999 },
  pressed: { transform: [{ scale: 0.97 }] },
  ghost: { backgroundColor: colors.chip },
  accent: { backgroundColor: colors.accent },
  buttonText: { color: colors.buttonText, fontWeight: "600" },
  ghostText: { color: colors.ink },
  });
}
