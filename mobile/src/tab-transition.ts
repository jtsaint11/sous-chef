import { Easing, type Animated } from "react-native";

export const TAB_TRANSITION_MS = 180;

export const tabTransitionSpec = {
  animation: "timing" as const,
  config: {
    duration: TAB_TRANSITION_MS,
    easing: Easing.out(Easing.cubic),
  },
};

export function forFadeLift({ current }: { current: { progress: Animated.Value } }) {
  return {
    sceneStyle: {
      opacity: current.progress.interpolate({
        inputRange: [-1, 0, 1],
        outputRange: [0, 1, 0],
      }),
      transform: [
        {
          translateY: current.progress.interpolate({
            inputRange: [-1, 0, 1],
            outputRange: [7, 0, 7],
          }),
        },
      ],
    },
  };
}
