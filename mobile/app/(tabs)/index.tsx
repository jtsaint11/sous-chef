import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import { Bell, Heart, Search } from "lucide-react-native";
import { SendButton } from "../../src/send";
import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { api } from "../../src/api";
import { refreshUnreadCount, useUnreadCount } from "../../src/notifications";
import { useSession } from "../../src/session";
import { colors, fonts } from "../../src/theme";
import type { FeedItem, Slide } from "../../src/types";
import { useScreenTop } from "../../src/back-button";
import { Avatar, SlideView, Wordmark } from "../../src/ui";

export default function HomeScreen() {
  const { user } = useSession();
  const router = useRouter();
  const top = useScreenTop(8);
  const unread = useUnreadCount();
  const [tab, setTab] = useState<"for-you" | "following">("for-you");
  const [items, setItems] = useState<FeedItem[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api<{ items: FeedItem[] }>(`/api/mobile/feed?tab=${tab}`);
      setItems(data.items);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the feed.");
    }
  }, [tab]);

  useEffect(() => {
    void load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      if (user) void refreshUnreadCount();
    }, [user]),
  );

  return (
    <View style={[styles.page, { paddingTop: top }]}>
      <View style={styles.header}>
        <View style={styles.bar}>
          <View style={styles.side}>
            <Pressable accessibilityLabel="Search" onPress={() => router.push("/search")} hitSlop={8} style={styles.iconButton}>
              <Search size={22} color={colors.ink} strokeWidth={1.7} />
            </Pressable>
          </View>
          <View style={styles.brand}>
            <Wordmark />
          </View>
          <View style={[styles.side, styles.sideEnd]}>
            <Pressable
              accessibilityLabel="Notifications"
              onPress={() => router.push(user ? "/notifications" : "/sign-in")}
              hitSlop={8}
              style={styles.iconButton}
            >
              <Bell size={22} color={colors.ink} strokeWidth={1.7} />
              {unread > 0 ? <View style={styles.dot} /> : null}
            </Pressable>
          </View>
        </View>
        <View style={styles.tabs}>
          <Pressable onPress={() => setTab("for-you")} style={styles.tab}>
            <Text style={[styles.tabText, tab === "for-you" && styles.tabOn]}>For You</Text>
            {tab === "for-you" ? <View style={styles.underline} /> : null}
          </Pressable>
          <Pressable onPress={() => setTab("following")} style={styles.tab}>
            <Text style={[styles.tabText, tab === "following" && styles.tabOn]}>Following</Text>
            {tab === "following" ? <View style={styles.underline} /> : null}
          </Pressable>
        </View>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FlatList
        data={items}
        keyExtractor={(item) => `${item.kind}-${item.id}`}
        refreshControl={<RefreshControl refreshing={false} onRefresh={() => void load()} />}
        renderItem={({ item }) => <FeedCard item={item} signedIn={Boolean(user)} onChange={load} />}
      />
    </View>
  );
}

function FeedCard({ item, signedIn, onChange }: { item: FeedItem; signedIn: boolean; onChange: () => Promise<void> }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const lastTap = useRef(0);
  const slides: Slide[] = item.media.length ? item.media : [{ url: item.image, kind: "image" }];
  const href = item.kind === "recipe" && item.recipeSlug ? `/recipe/${item.recipeSlug}` : item.recipeSlug ? `/recipe/${item.recipeSlug}` : `/user/${item.username}`;

  async function like(force?: boolean) {
    if (!signedIn) return;
    const on = force ?? !item.liked;
    await api("/api/mobile/like", { method: "POST", body: JSON.stringify({ targetType: item.kind, targetId: item.id, on }) });
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await onChange();
  }

  function onPhoto() {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      void like(true);
      lastTap.current = 0;
      return;
    }
    lastTap.current = now;
    setTimeout(() => {
      if (lastTap.current && Date.now() - lastTap.current >= 280) router.push(href);
    }, 290);
  }

  return (
    <View style={styles.card}>
      <Pressable style={styles.byline} onPress={() => router.push(`/user/${item.username}`)}>
        <Avatar name={item.displayName} uri={item.avatarUrl} />
        <View>
          <Text style={styles.name}>{item.displayName}</Text>
          <Text style={styles.handle}>@{item.username}</Text>
        </View>
      </Pressable>
      <Pressable onPress={onPhoto}>
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(event) => setIndex(Math.round(event.nativeEvent.contentOffset.x / width))}
        >
          {slides.map((slide, slideIndex) => (
            <View key={`${slide.url}-${slideIndex}`} style={{ width }}>
              <SlideView slide={slide} active={slideIndex === index} />
            </View>
          ))}
        </ScrollView>
      </Pressable>
      <View style={styles.actions}>
        <Pressable onPress={() => void like()} style={styles.like}>
          <Heart size={22} color={item.liked ? colors.accent : colors.ink} fill={item.liked ? colors.accent : "transparent"} strokeWidth={1.6} />
          <Text style={styles.count}>{item.likeCount}</Text>
        </Pressable>
        <Text style={styles.count}>{item.commentCount} comments</Text>
        <SendButton targetType={item.kind} targetId={item.id} />
      </View>
      <Pressable onPress={() => router.push(href)}>
        <Text style={styles.title}>{item.title}</Text>
        {item.body ? <Text style={styles.body} numberOfLines={3}>{item.body}</Text> : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  header: { backgroundColor: colors.paper },
  bar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, minHeight: 48 },
  side: { width: 52, alignItems: "flex-start", justifyContent: "center" },
  sideEnd: { alignItems: "flex-end" },
  brand: { flex: 1, alignItems: "center" },
  iconButton: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  dot: { position: "absolute", top: 8, right: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
  tabs: { flexDirection: "row", borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  tab: { flex: 1, alignItems: "center", paddingTop: 10, paddingBottom: 10 },
  tabText: { color: colors.muted, fontWeight: "600", fontSize: 15 },
  tabOn: { color: colors.ink },
  underline: { position: "absolute", left: 24, right: 24, bottom: 0, height: 2, backgroundColor: colors.accent },
  error: { color: colors.accent, paddingHorizontal: 16 },
  card: { backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.line, marginBottom: 10 },
  byline: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12 },
  name: { fontWeight: "600", color: colors.ink },
  handle: { color: colors.muted, fontSize: 12 },
  actions: { flexDirection: "row", alignItems: "center", gap: 16, paddingHorizontal: 12, paddingTop: 10 },
  like: { flexDirection: "row", alignItems: "center", gap: 6 },
  count: { color: colors.ink },
  title: { fontFamily: fonts.display, fontSize: 28, color: colors.ink, paddingHorizontal: 12, paddingTop: 8 },
  body: { fontFamily: fonts.displayItalic, fontSize: 16, color: colors.ink, paddingHorizontal: 12, paddingBottom: 14, paddingTop: 4 },
});
