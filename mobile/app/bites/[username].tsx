import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useVideoPlayer, VideoView } from "expo-video";
import { X } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { PanResponder, Pressable, StyleSheet, Text, View } from "react-native";
import { api, mediaUrl } from "../../src/api";
import { useScreenTop } from "../../src/back-button";
import type { BiteGroup, BiteItem, BiteTrayData } from "../../src/bites";
import { useSession } from "../../src/session";
import { useLightStatusBar } from "../../src/theme";
import { Avatar } from "../../src/ui";
import { claimPlayer, preparePlayer, registerPlayer } from "../../src/video-player";
import { ENABLE_BITES } from "../../src/flags";

function ago(iso: string) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m`;
  return `${Math.round(minutes / 60)}h`;
}

export default function BiteViewerScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const router = useRouter();
  if (!ENABLE_BITES) {
    router.replace("/");
    return null;
  }
  const top = useScreenTop(8);
  const { user } = useSession();
  const [groups, setGroups] = useState<BiteGroup[]>([]);
  const [groupIndex, setGroupIndex] = useState(0);
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const seen = useRef(new Set<string>());
  useLightStatusBar();

  useEffect(() => {
    api<BiteTrayData>("/api/mobile/bites")
      .then((data) => {
        const next = data.groups ?? [];
        setGroups(next);
        const start = Math.max(0, next.findIndex((group) => group.username === username));
        setGroupIndex(start);
        setSlide(0);
      })
      .catch(() => undefined);
  }, [username]);

  const group = groups[groupIndex];
  const bite = group?.bites[slide];

  useEffect(() => {
    if (!bite || !user || seen.current.has(bite.id)) return;
    seen.current.add(bite.id);
    void api(`/api/mobile/bites/${bite.id}/view`, { method: "POST" }).catch(() => undefined);
    setGroups((current) =>
      current.map((item) => {
        if (item.username !== group?.username) return item;
        const bites = item.bites.map((entry) => (entry.id === bite.id ? { ...entry, seen: true } : entry));
        return { ...item, bites, hasUnseen: bites.some((entry) => !entry.seen) };
      }),
    );
  }, [bite, group?.username, user]);

  function close() {
    router.back();
  }

  function go(delta: number) {
    if (!group) return;
    const nextSlide = slide + delta;
    if (nextSlide >= 0 && nextSlide < group.bites.length) {
      setSlide(nextSlide);
      setProgress(0);
      return;
    }
    const nextGroup = groupIndex + (delta > 0 ? 1 : -1);
    if (nextGroup < 0 || nextGroup >= groups.length) {
      if (delta > 0) close();
      return;
    }
    setGroupIndex(nextGroup);
    setSlide(delta > 0 ? 0 : Math.max(0, (groups[nextGroup]?.bites.length ?? 1) - 1));
    setProgress(0);
  }

  useEffect(() => {
    if (!bite || bite.kind !== "image" || paused) return;
    const started = Date.now() - progress * 5000;
    const timer = setInterval(() => {
      const next = Math.min(1, (Date.now() - started) / 5000);
      setProgress(next);
      if (next >= 1) go(1);
    }, 50);
    return () => clearInterval(timer);
    // Resume from the progress captured when this slide or pause state changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bite?.id, paused]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) => gesture.dy > 12 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dy > 80) close();
        },
      }),
    // close uses the current router.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  async function remove() {
    if (!bite) return;
    await api(`/api/mobile/bites/${bite.id}`, { method: "DELETE" });
    close();
  }

  if (!group || !bite) {
    return (
      <View style={styles.page}>
        <StatusBar style="light" />
      </View>
    );
  }

  return (
    <View style={styles.page} {...pan.panHandlers}>
      <StatusBar style="light" />
      {bite.kind === "video" ? (
        <BiteVideo bite={bite} paused={paused} onProgress={setProgress} onEnded={() => go(1)} />
      ) : (
        <Image source={{ uri: mediaUrl(bite.mediaUrl) }} style={StyleSheet.absoluteFill} contentFit="cover" />
      )}
      <View style={[styles.chrome, { paddingTop: top }]}>
        <View style={styles.bars}>
          {group.bites.map((item, index) => (
            <View key={item.id} style={styles.bar}>
              <View style={[styles.fill, { width: `${index < slide ? 100 : index === slide ? Math.round(progress * 100) : 0}%` }]} />
            </View>
          ))}
        </View>
        <View style={styles.meta}>
          <Avatar name={group.displayName} uri={group.avatarUrl} size={32} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{group.displayName}</Text>
            <Text style={styles.time}>{ago(bite.createdAt)}</Text>
          </View>
          {group.isSelf ? (
            <Pressable onPress={() => void remove()}>
              <Text style={styles.delete}>Delete</Text>
            </Pressable>
          ) : null}
          <Pressable accessibilityLabel="Close" onPress={close} hitSlop={8}>
            <X size={22} color="#fff" />
          </Pressable>
        </View>
        <View style={styles.stage}>
          <Pressable
            style={styles.left}
            onPress={() => go(-1)}
            onLongPress={() => setPaused(true)}
            onPressOut={() => setPaused(false)}
            delayLongPress={180}
          />
          <Pressable
            style={styles.right}
            onPress={() => go(1)}
            onLongPress={() => setPaused(true)}
            onPressOut={() => setPaused(false)}
            delayLongPress={180}
          />
        </View>
        <View style={styles.bottom}>
          {bite.caption ? <Text style={styles.caption}>{bite.caption}</Text> : null}
          {bite.recipeSlug ? (
            <Pressable style={styles.recipe} onPress={() => router.push(`/recipe/${bite.recipeSlug}`)}>
              <Text style={styles.recipeText}>View Recipe</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function BiteVideo({
  bite,
  paused,
  onProgress,
  onEnded,
}: {
  bite: BiteItem;
  paused: boolean;
  onProgress: (value: number) => void;
  onEnded: () => void;
}) {
  const player = useVideoPlayer({ uri: mediaUrl(bite.mediaUrl), useCaching: true }, (instance) => {
    preparePlayer(instance, false);
    instance.play();
  });
  const ended = useRef(onEnded);
  ended.current = onEnded;

  useEffect(() => registerPlayer(player), [player]);

  useEffect(() => {
    if (paused) player.pause();
    else {
      claimPlayer(player);
      player.play();
    }
  }, [paused, player]);

  useEffect(() => {
    const sub = player.addListener("playToEnd", () => ended.current());
    const tick = setInterval(() => {
      const duration = player.duration || 0;
      if (duration > 0) onProgress(Math.min(1, player.currentTime / duration));
    }, 120);
    return () => {
      sub.remove();
      clearInterval(tick);
    };
  }, [onProgress, player]);

  return (
    <View style={StyleSheet.absoluteFill}>
      {bite.posterUrl ? <Image source={{ uri: mediaUrl(bite.posterUrl) }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#000" },
  chrome: { flex: 1 },
  bars: { flexDirection: "row", gap: 4, paddingHorizontal: 12 },
  bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.35)", overflow: "hidden" },
  fill: { height: 3, backgroundColor: "#fff" },
  meta: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  name: { color: "#fff", fontWeight: "700" },
  time: { color: "rgba(255,255,255,0.75)", fontSize: 12 },
  delete: { color: "#fff", fontWeight: "600", marginRight: 8 },
  stage: { flex: 1, flexDirection: "row" },
  left: { width: "33%" },
  right: { width: "67%" },
  bottom: { paddingHorizontal: 16, paddingBottom: 28, gap: 10 },
  caption: { color: "#fff", fontSize: 22, lineHeight: 28 },
  recipe: { alignSelf: "flex-start", backgroundColor: "#fff", borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  recipeText: { color: "#1C1917", fontWeight: "700" },
});
