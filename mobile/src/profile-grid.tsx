import { useRouter } from "expo-router";
import { Heart, Play } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useTheme } from "./theme";
import { RecipeThumb } from "./thumb";

export type ProfileTile = {
  key: string;
  href: string;
  image: string;
  title: string;
  video?: boolean;
  likes?: number;
};

export function ProfileGrid({ items }: { items: ProfileTile[] }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  const { width } = useWindowDimensions();
  const tile = width / 3;

  return (
    <View style={styles.grid}>
      {items.map((item) => (
        <Pressable
          key={item.key}
          accessibilityLabel={item.title}
          style={{ width: tile }}
          onPress={() => router.push(item.href as never)}
        >
          <View style={{ width: tile, aspectRatio: 3 / 4, backgroundColor: colors.chip }}>
            <RecipeThumb uri={item.image} video={item.video} style={{ width: tile, aspectRatio: 3 / 4, backgroundColor: colors.chip }} />
            {item.video ? (
              <>
                <View style={styles.playBadge}>
                  <Play size={11} color="#FFFFFF" fill="#FFFFFF" />
                </View>
                {typeof item.likes === "number" ? (
                  <View style={styles.videoLikes}>
                    <Heart size={11} color="#FFFFFF" />
                    <Text style={styles.likeCount}>{item.likes}</Text>
                  </View>
                ) : null}
              </>
            ) : (
              <View style={styles.scrim}>
                <Text numberOfLines={2} style={styles.title}>{item.title}</Text>
                <View style={styles.meta}>
                  {typeof item.likes === "number" ? (
                    <View style={styles.likes}>
                      <Heart size={11} color="#FFFFFF" />
                      <Text style={styles.likeCount}>{item.likes}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            )}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    grid: { flexDirection: "row", flexWrap: "wrap" },
    scrim: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: 8,
      paddingBottom: 8,
      paddingTop: 28,
      backgroundColor: "rgba(0,0,0,0.38)",
    },
    title: { color: "#FFFFFF", fontSize: 11, fontWeight: "700", lineHeight: 14 },
    meta: { marginTop: 4, flexDirection: "row", alignItems: "center", gap: 8 },
    likes: { flexDirection: "row", alignItems: "center", gap: 3 },
    likeCount: { color: "#FFFFFF", fontSize: 10, fontWeight: "700" },
    playBadge: {
      position: "absolute",
      right: 6,
      bottom: 6,
      width: 22,
      height: 22,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(0,0,0,0.55)",
    },
    videoLikes: {
      position: "absolute",
      left: 6,
      bottom: 6,
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      borderRadius: 999,
      backgroundColor: "rgba(0,0,0,0.45)",
      paddingHorizontal: 6,
      paddingVertical: 3,
    },
  });
}
