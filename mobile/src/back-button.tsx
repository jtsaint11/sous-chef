import { useRouter } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { Pressable, StyleSheet, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { hapticSelect } from "./haptics";
import { useTheme } from "./theme";

export function useScreenTop(extra = 16) {
  const insets = useSafeAreaInsets();
  return insets.top + extra;
}

export function BackButton({
  label = "Back",
  onPress,
  tone = "paper",
  flush = false,
}: {
  label?: string;
  onPress?: () => void;
  tone?: "paper" | "cook";
  flush?: boolean;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  const cook = tone === "cook";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      onPress={() => {
        hapticSelect();
        if (onPress) onPress();
        else router.back();
      }}
      style={({ pressed }) => [styles.button, flush && styles.flush, cook && styles.cook, pressed && (cook ? styles.cookPressed : styles.pressed)]}
    >
      <ChevronLeft size={18} color={cook ? "#f6efe6" : colors.ink} strokeWidth={1.8} />
      <Text style={[styles.label, cook && styles.cookLabel]}>{label}</Text>
    </Pressable>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  button: {
    alignSelf: "flex-start",
    minHeight: 38,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    marginBottom: 18,
  },
  flush: { marginBottom: 0 },
  pressed: { backgroundColor: colors.chip },
  label: { color: colors.ink, fontWeight: "600", fontSize: 15 },
  cook: { backgroundColor: "rgba(255,255,255,0.08)", borderColor: "rgba(246,239,230,0.28)" },
  cookPressed: { backgroundColor: "rgba(255,255,255,0.16)" },
  cookLabel: { color: "#f6efe6" },
  });
}
