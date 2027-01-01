import * as Haptics from "expo-haptics";
import { useEffect, useRef } from "react";
import { Animated, View } from "react-native";
import Svg, { Path } from "react-native-svg";

const CROWN =
  "M50 1.2C57.2 1.2 62.6 5.4 64.6 12.2C70.4 10.2 77.6 13.4 80.6 20.2C88.2 18.2 97.4 24.6 98.6 34.6C99.6 43.2 94.2 51.2 86.4 55.4C83.2 63.6 81.2 74.2 80.6 85.6C71.2 83.8 61 82.8 50 82.6C39 82.8 28.8 83.8 19.4 85.6C18.8 74.2 16.8 63.6 13.6 55.4C5.8 51.2 0.4 43.2 1.4 34.6C2.6 24.6 11.8 18.2 19.4 20.2C22.4 13.4 29.6 10.2 35.4 12.2C37.4 5.4 42.8 1.2 50 1.2Z";
const BAND =
  "M18.8 90.4C28.6 88.4 39 87.4 50 87.2C61 87.4 71.4 88.4 81.2 90.4L81.6 101.6C81.6 102.6 80.6 103.2 79.4 103.2H20.6C19.4 103.2 18.4 102.6 18.4 101.6Z";

export function likeHaptic(liked: boolean) {
  if (!liked) {
    void Haptics.selectionAsync();
    return;
  }
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  setTimeout(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, 70);
}

export function LikeHat({ liked, color, size = 18 }: { liked: boolean; color: string; size?: number }) {
  const paint = liked ? "#E85D04" : color;
  const scale = useRef(new Animated.Value(1)).current;
  const tilt = useRef(new Animated.Value(0)).current;
  const halo = useRef(new Animated.Value(0)).current;
  const ready = useRef(false);
  const wasLiked = useRef(liked);

  useEffect(() => {
    if (!ready.current) {
      ready.current = true;
      wasLiked.current = liked;
      return;
    }
    const becameLiked = liked && !wasLiked.current;
    wasLiked.current = liked;
    if (!becameLiked) return;
    scale.setValue(1);
    tilt.setValue(0);
    halo.setValue(0);
    Animated.parallel([
      Animated.sequence([
        Animated.spring(scale, { toValue: 1.38, friction: 4, tension: 220, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 0.92, friction: 5, tension: 240, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, friction: 5, tension: 220, useNativeDriver: true }),
      ]),
      Animated.sequence([
        Animated.timing(tilt, { toValue: -10, duration: 90, useNativeDriver: true }),
        Animated.timing(tilt, { toValue: 4, duration: 90, useNativeDriver: true }),
        Animated.timing(tilt, { toValue: 0, duration: 80, useNativeDriver: true }),
      ]),
      Animated.timing(halo, { toValue: 1, duration: 320, useNativeDriver: true }),
    ]).start();
  }, [halo, liked, scale, tilt]);

  const rotate = tilt.interpolate({ inputRange: [-10, 0, 4], outputRange: ["-10deg", "0deg", "4deg"] });
  const haloScale = halo.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.8] });
  const haloOpacity = halo.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 0.55, 0] });

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 2,
          borderColor: "#E85D04",
          opacity: haloOpacity,
          transform: [{ scale: haloScale }],
        }}
      />
      <Animated.View style={{ transform: [{ scale }, { rotate }] }}>
        <Svg width={size} height={size} viewBox="-6 -6 112 118">
          <Path d={CROWN} fill={liked ? paint : "none"} stroke={paint} strokeWidth={liked ? 0 : 8} strokeLinejoin="round" strokeLinecap="round" />
          <Path d={BAND} fill={liked ? paint : "none"} stroke={paint} strokeWidth={liked ? 0 : 7.5} strokeLinejoin="round" strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </View>
  );
}
