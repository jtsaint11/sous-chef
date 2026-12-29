import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from "expo-router/js-tabs";
import * as Haptics from "expo-haptics";
import { use, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { useReduceMotion } from "./reduce-motion";
import { useTheme } from "./theme";

const BAR_HEIGHT = 49;
const INDICATOR_WIDTH = 18;

export function PassataTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const onHeightChange = use(BottomTabBarHeightCallbackContext);
  const visibleRoutes = useMemo(
    () =>
      state.routes.filter((route) => {
        const style = StyleSheet.flatten(descriptors[route.key]?.options.tabBarItemStyle);
        return style?.display !== "none";
      }),
    [descriptors, state.routes],
  );
  const focusedKey = state.routes[state.index]?.key;
  const focusedVisibleIndex = Math.max(
    0,
    visibleRoutes.findIndex((route) => route.key === focusedKey),
  );
  const indicator = useRef(new Animated.Value(focusedVisibleIndex)).current;
  const [rowWidth, setRowWidth] = useState(0);

  useEffect(() => {
    if (reduceMotion) {
      indicator.setValue(focusedVisibleIndex);
      return;
    }
    Animated.timing(indicator, {
      toValue: focusedVisibleIndex,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [focusedVisibleIndex, indicator, reduceMotion]);

  const tabWidth = visibleRoutes.length ? 1 / visibleRoutes.length : 1;

  return (
    <View
      onLayout={(event) => {
        const height = event.nativeEvent.layout.height;
        onHeightChange?.(height);
      }}
      style={[
        styles.bar,
        {
          backgroundColor: colors.paper,
          borderTopColor: colors.line,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <View
        style={styles.row}
        onLayout={(event) => {
          setRowWidth(event.nativeEvent.layout.width);
        }}
      >
        {rowWidth > 0 && visibleRoutes.length > 1 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.indicator,
              {
                backgroundColor: colors.accent,
                width: INDICATOR_WIDTH,
                transform: [
                  {
                    translateX: indicator.interpolate({
                      inputRange: visibleRoutes.map((_, index) => index),
                      outputRange: visibleRoutes.map((_, index) => {
                        const slot = rowWidth * tabWidth;
                        return slot * index + slot / 2 - INDICATOR_WIDTH / 2;
                      }),
                    }),
                  },
                ],
              },
            ]}
          />
        ) : null}
        {visibleRoutes.map((route) => {
          const focused = route.key === focusedKey;
          const { options } = descriptors[route.key];
          const color = focused ? colors.ink : colors.muted;
          const label = typeof options.tabBarLabel === "string" ? options.tabBarLabel : (options.title ?? route.name);
          const icon = options.tabBarIcon?.({ focused, color, size: 22 });
          return (
            <TabItem
              key={route.key}
              label={label}
              color={color}
              focused={focused}
              reduceMotion={reduceMotion}
              icon={icon}
              onPress={() => {
                const event = emitter.emit({
                  type: "tabPress",
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!focused && !event.defaultPrevented) navigateToTab(route.key);
              }}
              onLongPress={() => {
                emitter.emit({
                  type: "tabLongPress",
                  target: route.key,
                });
              }}
            />
          );
        })}
      </View>
    </View>
  );
}

function TabItem({
  label,
  color,
  focused,
  reduceMotion,
  icon,
  onPress,
  onLongPress,
}: {
  label: string;
  color: string;
  focused: boolean;
  reduceMotion: boolean;
  icon: ReactNode;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  function pressIn() {
    if (!reduceMotion) void Haptics.selectionAsync();
    if (reduceMotion) return;
    Animated.timing(scale, { toValue: 0.92, duration: 80, useNativeDriver: true }).start();
  }

  function pressOut() {
    if (reduceMotion) return;
    Animated.timing(scale, { toValue: 1, duration: 120, useNativeDriver: true }).start();
  }

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={pressIn}
      onPressOut={pressOut}
      style={styles.item}
    >
      <Animated.View style={{ transform: [{ scale }], alignItems: "center", gap: 2 }}>
        {icon}
        <Text style={[styles.label, { color }]}>{label}</Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  row: {
    height: BAR_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
  },
  item: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontSize: 11,
  },
  indicator: {
    position: "absolute",
    top: 4,
    height: 2,
    borderRadius: 999,
  },
});
