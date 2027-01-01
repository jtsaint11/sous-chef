import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { api } from "../../src/api";
import { BackButton, useScreenTop } from "../../src/back-button";
import { LikeHat, likeHaptic } from "../../src/like-hat";
import { ReportLink, SafetyFooter } from "../../src/safety";
import { SaveBook, saveHaptic } from "../../src/save-book";
import { SendButton } from "../../src/send";
import { useSession } from "../../src/session";
import { useTheme, fonts } from "../../src/theme";
import type { Slide } from "../../src/types";
import { Avatar, Button, SlideView } from "../../src/ui";
import { DeleteContent } from "../../src/delete-content";

type Post = {
  id: string;
  notes: string;
  media: Slide[];
  image: string;
  createdAt: string;
  recipeSlug: string | null;
  recipeTitle: string | null;
  remixed: boolean;
  likeCount: number;
  liked: boolean;
  bookmarked: boolean;
  blockedByMe: boolean;
  isAuthor: boolean;
  author: { username: string; displayName: string; avatarUrl: string };
  comments: { id: string; body: string; displayName: string; username: string }[];
};

export default function PostScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useSession();
  const { width } = useWindowDimensions();
  const top = useScreenTop();
  const [post, setPost] = useState<Post | null>(null);
  const [index, setIndex] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const data = await api<{ post: Post }>(`/api/mobile/posts/${id}`);
    setPost(data.post);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "That plate is gone."));
  }, [id]);

  async function like() {
    if (!post) return;
    const on = !post.liked;
    setPost({ ...post, liked: on, likeCount: Math.max(0, post.likeCount + (on ? 1 : -1)) });
    likeHaptic(on);
    try {
      await api("/api/mobile/like", { method: "POST", body: JSON.stringify({ targetType: "post", targetId: post.id, on }) });
      await load();
    } catch {
      await load();
    }
  }

  async function save() {
    if (!post) return;
    const on = !post.bookmarked;
    setPost({ ...post, bookmarked: on });
    saveHaptic(on);
    try {
      await api("/api/mobile/save", { method: "POST", body: JSON.stringify({ targetType: "post", targetId: post.id, on }) });
    } catch {
      await load();
    }
  }

  async function sendComment() {
    if (!post || !comment.trim()) return;
    await api("/api/mobile/comment", { method: "POST", body: JSON.stringify({ targetType: "post", targetId: post.id, body: comment }) });
    setComment("");
    await load();
  }

  if (!post) {
    return (
      <View style={[styles.page, { paddingTop: top, paddingHorizontal: 16 }]}>
        <BackButton />
        <Text style={styles.error}>{error || "Loading"}</Text>
      </View>
    );
  }

  const slides = post.media.length ? post.media : post.image ? [{ url: post.image, kind: "image" as const }] : [];

  if (post.blockedByMe) {
    return (
      <View style={[styles.page, { paddingTop: top, paddingHorizontal: 16 }]}>
        <BackButton />
        <Text style={styles.title}>Hidden</Text>
        <Text style={styles.meta}>You blocked this cook, so this plate stays out of your feed.</Text>
        {post.isAuthor ? null : (
          <SafetyFooter
            targetType="post"
            targetId={post.id}
            username={post.author.username}
            blocked
            onDone={() => void load()}
          />
        )}
      </View>
    );
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      <BackButton />
      <Pressable style={styles.byline} onPress={() => router.push(`/user/${post.author.username}`)}>
        <Avatar name={post.author.displayName} uri={post.author.avatarUrl} />
        <Text style={styles.author}>{post.author.displayName}</Text>
      </Pressable>
      {slides.length ? (
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={(event) => setIndex(Math.round(event.nativeEvent.contentOffset.x / Math.max(1, width - 32)))}
        >
          {slides.map((slide, slideIndex) => (
            <View key={`${slide.url}-${slideIndex}`} style={{ width: width - 32 }}>
              <SlideView slide={slide} active={slideIndex === index} warm={slideIndex === index || slideIndex === index + 1} />
            </View>
          ))}
        </ScrollView>
      ) : null}
      <Text style={styles.kicker}>I cooked this</Text>
      <Pressable onPress={() => (post.recipeSlug ? router.push(`/recipe/${post.recipeSlug}`) : undefined)}>
        <Text style={styles.title}>{post.recipeTitle ?? "A dish"}</Text>
      </Pressable>
      {post.notes ? <Text style={styles.headnote}>{post.notes}</Text> : <Text style={styles.meta}>No tweak notes on this one.</Text>}
      <View style={styles.actions}>
        <Pressable accessibilityLabel={post.liked ? "Unlike" : "Like"} onPress={() => void like()} style={styles.like}>
          <LikeHat liked={post.liked} color={colors.ink} size={22} />
          <Text style={[styles.likeCount, post.liked ? { color: colors.accent } : null]}>{post.likeCount}</Text>
        </Pressable>
        <Pressable accessibilityLabel={post.bookmarked ? "Unsave" : "Save"} onPress={() => void save()} style={styles.like}>
          <SaveBook saved={Boolean(post.bookmarked)} color={colors.ink} size={22} />
        </Pressable>
        <SendButton targetType="post" targetId={post.id} />
      </View>
      {post.isAuthor ? (
        <DeleteContent
          kind="post"
          endpoint={`/api/mobile/posts/${post.id}`}
          onDeleted={() => router.replace(`/user/${post.author.username}`)}
        />
      ) : null}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Comments</Text>
        {post.comments.map((item) => (
          <View key={item.id}>
            <Text style={styles.line}>{item.displayName}: {item.body}</Text>
            {user && item.username !== user.username ? <ReportLink targetType="comment" targetId={item.id} /> : null}
          </View>
        ))}
        <TextInput style={styles.input} placeholder="Add a comment" placeholderTextColor={colors.muted} value={comment} onChangeText={setComment} />
        <Button label="Comment" onPress={() => void sendComment()} />
      </View>
      {post.isAuthor ? null : (
        <SafetyFooter
          targetType="post"
          targetId={post.id}
          username={post.author.username}
          blocked={post.blockedByMe}
          onDone={() => {
            if (post.blockedByMe) void load();
            else router.back();
          }}
        />
      )}
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.paper },
    content: { padding: 16, paddingBottom: 48, gap: 8 },
    kicker: { color: colors.muted, letterSpacing: 1.4, textTransform: "uppercase", fontSize: 11, fontWeight: "700" },
    title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink, lineHeight: 42 },
    byline: { flexDirection: "row", alignItems: "center", gap: 10 },
    author: { fontWeight: "600", color: colors.ink },
    headnote: { fontFamily: fonts.displayItalic, fontSize: 20, color: colors.ink, lineHeight: 28 },
    meta: { color: colors.muted },
    actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" },
    like: { minHeight: 40, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 8 },
    likeCount: { color: colors.ink, fontSize: 14, fontWeight: "600" },
    card: { marginTop: 22, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 16, gap: 8 },
    cardTitle: { fontFamily: fonts.display, fontSize: 24, color: colors.ink },
    line: { color: colors.ink, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.line },
    input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, padding: 12, color: colors.ink },
    error: { color: colors.accent },
  });
}
