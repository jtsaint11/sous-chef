import * as Haptics from "expo-haptics";
import { useEffect, useRef } from "react";
import { Animated } from "react-native";
import Svg, { Path } from "react-native-svg";

const OPEN_BOOK_LEFT =
  "M11.15 6.55C9.4 5.05 7.15 4.45 4.15 4.55C3.45 4.57 2.9 5.12 2.9 5.82V16.85C2.9 17.55 3.45 18.1 4.15 18.12C7.05 18.22 9.35 18.85 11.15 20.35Z";
const OPEN_BOOK_RIGHT =
  "M12.85 6.55C14.6 5.05 16.85 4.45 19.85 4.55C20.55 4.57 21.1 5.12 21.1 5.82V16.85C21.1 17.55 20.55 18.1 19.85 18.12C16.95 18.22 14.65 18.85 12.85 20.35Z";

export function saveHaptic(saved: boolean) {
  if (!saved) {
    void Haptics.selectionAsync();
    return;
  }
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  setTimeout(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, 70);
}

export function OpenBookIcon({ color, size = 22, filled = false }: { color: string; size?: number; filled?: boolean }) {
  const paint = filled ? "#E85D04" : color;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={OPEN_BOOK_LEFT} fill={filled ? paint : "none"} stroke={paint} strokeWidth="1.85" strokeLinejoin="round" strokeLinecap="round" />
      <Path d={OPEN_BOOK_RIGHT} fill={filled ? paint : "none"} stroke={paint} strokeWidth="1.85" strokeLinejoin="round" strokeLinecap="round" />
      <Path d="M12 6.7v13.4" stroke={filled ? "#FFF8F2" : paint} strokeWidth="1.7" strokeLinecap="round" />
    </Svg>
  );
}

export function SaveBook({ saved, color, size = 20 }: { saved: boolean; color: string; size?: number }) {
  const paint = saved ? "#E85D04" : color;
  const scale = useRef(new Animated.Value(1)).current;
  const ready = useRef(false);
  const wasSaved = useRef(saved);

  useEffect(() => {
    if (!ready.current) {
      ready.current = true;
      wasSaved.current = saved;
      return;
    }
    const becameSaved = saved && !wasSaved.current;
    wasSaved.current = saved;
    if (!becameSaved) return;
    scale.setValue(1);
    Animated.sequence([
      Animated.spring(scale, { toValue: 1.28, friction: 4, tension: 220, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 0.94, friction: 5, tension: 240, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 5, tension: 220, useNativeDriver: true }),
    ]).start();
  }, [saved, scale]);

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d={OPEN_BOOK_LEFT} fill={saved ? paint : "none"} stroke={paint} strokeWidth="1.85" strokeLinejoin="round" strokeLinecap="round" />
        <Path d={OPEN_BOOK_RIGHT} fill={saved ? paint : "none"} stroke={paint} strokeWidth="1.85" strokeLinejoin="round" strokeLinecap="round" />
        <Path d="M12 6.7v13.4" stroke={saved ? "#FFF8F2" : paint} strokeWidth="1.7" strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}
