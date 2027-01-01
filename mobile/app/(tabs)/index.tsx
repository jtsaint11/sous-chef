import { useFocusEffect, useIsFocused, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { Bell, MessageCircle, Search } from "lucide-react-native";
import { SendButton } from "../../src/send";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { AppState, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { api } from "../../src/api";
import { refreshUnreadCount, useUnreadCount } from "../../src/notifications";
import { useSession } from "../../src/session";
import { useTheme, fonts } from "../../src/theme";
import type { FeedItem, Slide } from "../../src/types";
import { useScreenTop } from "../../src/back-button";
import { Avatar, FeedMuteButton, SlideView, Wordmark } from "../../src/ui";
import { prefetchClip } from "../../src/video-cache";
import { BitesTray, type BiteTrayData } from "../../src/bites";
import { LikeHat, likeHaptic } from "../../src/like-hat";
import { SaveBook, saveHaptic } from "../../src/save-book";
import { onHomeRefresh } from "../../src/home-refresh";
import { RemixAttribution, RemixButton } from "../../src/remix";
import { ENABLE_BITES, ENABLE_MESSAGES } from "../../src/flags";

function ago(iso?: string) {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 14) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function kicker(tags?: string[]) {
  return (tags ?? []).slice(0, 2).map((tag) => tag.replace(/-/g, " ").toUpperCase()).join(" · ");
}

function metaLine(item: FeedItem) {
  const parts = [
    item.prepMinutes ? `${item.prepMinutes}m prep` : null,
    item.cookMinutes ? `${item.cookMinutes}m cook` : null,
    item.servings ? `${item.servings} servings` : null,
  ].filter(Boolean);
  return parts.join(" · ");
}

export default function HomeScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const ink = colors.ink;
  const { user } = useSession();
  const router = useRouter();
  const top = useScreenTop(8);
  const unread = useUnreadCount();
  const [tab, setTab] = useState<"curated" | "following">("curated");
  const [items, setItems] = useState<FeedItem[]>([]);
  const [bites, setBites] = useState<BiteTrayData | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const list = useRef<FlatList<FeedItem>>(null);
  const focused = useIsFocused();
  const [appActive, setAppActive] = useState(AppState.currentState === "active");
  const [visibleKey, setVisibleKey] = useState<string | null>(null);
  const viewability = useRef({ itemVisiblePercentThreshold: 38, minimumViewTime: 0 }).current;
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: { isViewable: boolean; item: FeedItem }[] }) => {
    const visible = viewableItems.filter((token) => token.isViewable && token.item);
    const pick = visible[0];
    setVisibleKey(pick?.item ? `${pick.item.kind}-${pick.item.id}` : null);
  }).current;
  const visibleIndex = Math.max(0, items.findIndex((item) => `${item.kind}-${item.id}` === visibleKey));

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => setAppActive(state === "active"));
    return () => sub.remove();
  }, []);

  const request = useRef(0);
  const load = useCallback(async () => {
    const ticket = ++request.current;
    const wanted = tab;
    try {
      const [data, tray] = await Promise.all([
        api<{ items: FeedItem[] }>(`/api/mobile/feed?tab=${wanted}`),
        ENABLE_BITES ? api<BiteTrayData>("/api/mobile/bites") : Promise.resolve(null),
      ]);
      if (ticket !== request.current) return;
      setItems(data.items);
      setBites(tray);
      setVisibleKey((current) => current ?? (data.items[0] ? `${data.items[0].kind}-${data.items[0].id}` : null));
      setError("");
    } catch (err) {
      if (ticket !== request.current) return;
      setError(err instanceof Error ? err.message : "Could not load the feed.");
    }
  }, [tab]);

  useEffect(() => {
    void load();
  }, [load]);

  const refreshHome = useCallback(async () => {
    list.current?.scrollToOffset({ offset: 0, animated: true });
    void Haptics.selectionAsync();
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  useEffect(() => onHomeRefresh(() => void refreshHome()), [refreshHome]);

  useFocusEffect(
    useCallback(() => {
      if (user) void refreshUnreadCount();
      void load();
    }, [user, load]),
  );

  return (
    <View style={[styles.page, { paddingTop: top }]}>
      <View style={styles.header}>
        <View style={styles.bar}>
          <View style={styles.side}>
            <Pressable accessibilityLabel="Search" onPress={() => router.push("/search")} hitSlop={8} style={styles.iconButton}>
              <Search size={22} color={ink} strokeWidth={1.7} />
            </Pressable>
          </View>
          <Pressable accessibilityLabel="Refresh feed" onPress={() => void refreshHome()} style={styles.brand}>
            <Wordmark mark={26} textSize={24} />
          </Pressable>
          <View style={[styles.side, styles.sideEnd]}>
            <Pressable
              accessibilityLabel="Notifications"
              onPress={() => router.push(user ? "/notifications" : "/sign-in")}
              hitSlop={8}
              style={styles.iconButton}
            >
              <Bell size={22} color={ink} strokeWidth={1.7} />
              {unread > 0 ? <View style={styles.dot} /> : null}
            </Pressable>
          </View>
        </View>
        <View style={styles.tabs}>
          <Pressable onPress={() => setTab("curated")} style={styles.tab}>
            <Text style={[styles.tabText, tab === "curated" && styles.tabOn]}>Curated</Text>
            {tab === "curated" ? <View style={styles.underline} /> : null}
          </Pressable>
          <Pressable onPress={() => setTab("following")} style={styles.tab}>
            <Text style={[styles.tabText, tab === "following" && styles.tabOn]}>Following</Text>
            {tab === "following" ? <View style={styles.underline} /> : null}
          </Pressable>
        </View>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FlatList
        ref={list}
        data={items}
        keyExtractor={(item) => `${item.kind}-${item.id}`}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: 16 }} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refreshHome()} />}
        ListHeaderComponent={ENABLE_BITES ? <BitesTray tray={bites} signedIn={Boolean(user)} /> : undefined}
        initialNumToRender={5}
        maxToRenderPerBatch={4}
        windowSize={9}
        viewabilityConfig={viewability}
        onViewableItemsChanged={onViewableItemsChanged}
        renderItem={({ item, index }) => (
          <FeedCard
            item={item}
            signedIn={Boolean(user)}
            onChange={load}
            playing={focused && appActive && visibleKey === `${item.kind}-${item.id}`}
            warm={focused && appActive && (index === visibleIndex || index === visibleIndex + 1)}
          />
        )}
      />
    </View>
  );
}

const FeedCard = memo(function FeedCard({ item, signedIn, onChange, playing, warm }: { item: FeedItem; signedIn: boolean; onChange: () => Promise<void>; playing: boolean; warm: boolean }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const ink = colors.ink;
  const router = useRouter();
  const { width } = useWindowDimensions();
  const cardWidth = width - 32;
  const [index, setIndex] = useState(0);
  const [liked, setLiked] = useState(item.liked);
  const [likes, setLikes] = useState(item.likeCount);
  const [saved, setSaved] = useState(item.bookmarked);
  const lastTap = useRef(0);
  useEffect(() => {
    setLiked(item.liked);
    setLikes(item.likeCount);
    setSaved(item.bookmarked);
  }, [item.bookmarked, item.likeCount, item.liked]);
  const slides: Slide[] = item.media.length ? item.media : [{ url: item.image, kind: "image" }];
  useEffect(() => {
    if (!warm) return;
    const media = item.media.length ? item.media : [{ url: item.image, kind: "image" as const }];
    for (const slide of media) {
      if (slide.kind === "video") void prefetchClip(slide.url);
    }
  }, [item.image, item.media, warm]);
  const recipeHref = item.recipeSlug ? `/recipe/${item.recipeSlug}` : `/user/${item.username}`;
  const detailHref = item.kind === "recipe" && item.recipeSlug ? `/recipe/${item.recipeSlug}` : item.kind === "post" ? `/post/${item.id}` : `/user/${item.username}`;

  async function like(force?: boolean) {
    if (!signedIn) return;
    const on = force ?? !liked;
    const previousLiked = liked;
    const previousLikes = likes;
    setLiked(on);
    setLikes((count) => Math.max(0, count + (on === liked ? 0 : on ? 1 : -1)));
    likeHaptic(on);
    try {
      await api("/api/mobile/like", { method: "POST", body: JSON.stringify({ targetType: item.kind, targetId: item.id, on }) });
    } catch {
      setLiked(previousLiked);
      setLikes(previousLikes);
    }
  }

  async function save() {
    if (!signedIn) return;
    const on = !saved;
    const previous = saved;
    setSaved(on);
    saveHaptic(on);
    try {
      await api("/api/mobile/save", { method: "POST", body: JSON.stringify({ targetType: item.kind, targetId: item.id, on }) });
    } catch {
      setSaved(previous);
    }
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
      if (lastTap.current && Date.now() - lastTap.current >= 280) router.push(detailHref);
    }, 290);
  }

  return (
    <View style={styles.card}>
      <Pressable style={styles.byline} onPress={() => router.push(`/user/${item.username}`)}>
        <Avatar name={item.displayName} uri={item.avatarUrl} size={34} />
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{item.displayName}</Text>
          <Text style={styles.time}>{ago(item.createdAt)}</Text>
        </View>
        {kicker(item.tags) ? <Text style={styles.kicker}>{kicker(item.tags)}</Text> : null}
      </Pressable>
      <View>
        <ScrollView
          horizontal
          pagingEnabled
          nestedScrollEnabled
          directionalLockEnabled
          decelerationRate="fast"
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={(event) => {
            const next = Math.round(event.nativeEvent.contentOffset.x / Math.max(1, cardWidth));
            setIndex((current) => (current === next ? current : next));
          }}
        >
          {slides.map((slide, slideIndex) => (
            <Pressable key={`${slide.url}-${slideIndex}`} onPress={onPhoto} style={{ width: cardWidth }}>
              <SlideView slide={slide} active={playing && slideIndex === index} warm={warm && (slideIndex === index || slideIndex === index + 1)} sound />
            </Pressable>
          ))}
        </ScrollView>
        {slides.length > 1 ? (
          <View pointerEvents="none" style={styles.counter}>
            <Text style={styles.counterText}>{index + 1}/{slides.length}</Text>
          </View>
        ) : null}
        {slides.length > 1 ? (
          <View pointerEvents="none" style={styles.dots}>
            {slides.map((slide, dot) => (
              <View key={`${slide.url}-dot`} style={[styles.dotSlide, dot === index ? styles.dotOn : null]} />
            ))}
          </View>
        ) : null}
        {slides[index]?.kind === "video" ? <FeedMuteButton /> : null}
      </View>
      <View style={styles.body}>
        <Pressable onPress={() => router.push(detailHref)}>
          <Text style={styles.title}>{item.title}</Text>
          {item.body ? <Text style={styles.copy} numberOfLines={3}>{item.body}</Text> : null}
        </Pressable>
        {item.parentSlug && item.parentTitle && item.parentUsername ? (
          <RemixAttribution slug={item.parentSlug} title={item.parentTitle} username={item.parentUsername} />
        ) : null}
        <View style={styles.bottom}>
          <Text style={styles.meta}>{metaLine(item)}</Text>
          {item.recipeSlug ? (
            <Pressable accessibilityLabel="Cook" onPress={() => router.push(recipeHref)} style={styles.cook}>
              <Text style={styles.cookText}>Cook</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
      <View style={styles.actions}>
        <Pressable accessibilityLabel={liked ? "Unlike" : "Like"} onPress={() => void like()} style={styles.countAction}>
          <LikeHat liked={liked} color={ink} size={18} />
          <Text style={[styles.count, liked ? { color: "#E85D04" } : null]}>{likes}</Text>
        </Pressable>
        <Pressable accessibilityLabel="Comments" onPress={() => router.push(detailHref)} style={styles.countAction}>
          <MessageCircle size={18} color={ink} strokeWidth={1.6} />
          <Text style={styles.count}>{item.commentCount}</Text>
        </Pressable>
        <Pressable accessibilityLabel={saved ? "Unsave" : "Save"} onPress={() => void save()} style={styles.action}>
          <SaveBook saved={saved} color={ink} size={20} />
        </Pressable>
        {item.recipeSlug ? <RemixButton slug={item.recipeSlug} compact /> : null}
        {ENABLE_MESSAGES ? <SendButton targetType={item.kind} targetId={item.id} /> : null}
      </View>
    </View>
  );
});

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  header: { backgroundColor: colors.paper, overflow: "visible" },
  bar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, minHeight: 52, overflow: "visible" },
  side: { width: 52, alignItems: "flex-start", justifyContent: "center" },
  sideEnd: { alignItems: "flex-end" },
  brand: { flex: 1, alignItems: "center", overflow: "visible" },
  iconButton: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  dot: { position: "absolute", top: 7, right: 7, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent, borderWidth: 1.5, borderColor: colors.paper },
  tabs: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: colors.line },
  tab: { flex: 1, alignItems: "center", paddingTop: 10, paddingBottom: 10 },
  tabText: { color: colors.muted, fontWeight: "600", fontSize: 15 },
  tabOn: { color: colors.ink },
  underline: { position: "absolute", left: "24%", right: "24%", bottom: 0, height: 2.5, borderTopLeftRadius: 99, borderTopRightRadius: 99, backgroundColor: colors.accent },
  error: { color: colors.accent, paddingHorizontal: 16, paddingTop: 8 },
  list: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 28 },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 16, overflow: "hidden" },
  byline: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  name: { fontSize: 14, fontWeight: "600", color: colors.ink },
  time: { marginTop: 1, fontSize: 12, color: colors.muted },
  kicker: { maxWidth: 148, textAlign: "right", fontSize: 11, fontWeight: "600", letterSpacing: 0.6, color: colors.muted },
  body: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 16 },
  title: { fontFamily: fonts.display, fontSize: 24, color: colors.ink, marginBottom: 6 },
  copy: { fontFamily: fonts.displayItalic, fontSize: 15, color: colors.body, lineHeight: 21, marginBottom: 12 },
  bottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  meta: { flex: 1, fontSize: 12.5, color: colors.muted },
  cook: { backgroundColor: colors.button, paddingVertical: 7, paddingHorizontal: 14, borderRadius: 8 },
  cookText: { color: colors.buttonText, fontSize: 12.5, fontWeight: "600" },
  actions: { flexDirection: "row", alignItems: "center", gap: 4, borderTopWidth: 1, borderTopColor: colors.line, paddingHorizontal: 8, paddingVertical: 4 },
  action: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  countAction: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 6 },
  count: { color: colors.ink, fontSize: 13, fontWeight: "600" },
  counter: { position: "absolute", top: 12, right: 12, borderRadius: 999, backgroundColor: "rgba(0,0,0,0.55)", paddingHorizontal: 8, paddingVertical: 3 },
  counterText: { color: "#FFFFFF", fontSize: 11, fontWeight: "600" },
  dots: { position: "absolute", left: 0, right: 0, bottom: 12, flexDirection: "row", justifyContent: "center", gap: 5 },
  dotSlide: { width: 6, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.45)" },
  dotOn: { backgroundColor: "#E85D04" },
  });
}
