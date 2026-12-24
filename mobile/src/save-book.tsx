import * as Haptics from "expo-haptics";
import { useEffect, useRef } from "react";
import { Animated } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";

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
        <Rect x="5" y="3.25" width="14" height="17.5" rx="1.7" fill={saved ? paint : "none"} stroke={paint} strokeWidth="1.75" />
        <Path d="M8.15 3.4v17.2" stroke={saved ? "#FAF9F6" : paint} strokeWidth="1.5" strokeLinecap="round" />
        <Path d="M14.1 3.35v4.7l1.55-1.15 1.55 1.15V3.35" fill={saved ? "#FAF9F6" : "none"} stroke={saved ? "#FAF9F6" : paint} strokeWidth="1.4" strokeLinejoin="round" />
      </Svg>
    </Animated.View>
  );
}
