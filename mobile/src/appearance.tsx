import { Monitor, Moon, Sun } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme, type Appearance } from "./theme";

const OPTIONS: { id: Appearance; label: string; Icon: typeof Sun }[] = [
  { id: "light", label: "Light", Icon: Sun },
  { id: "dark", label: "Dark", Icon: Moon },
  { id: "system", label: "System", Icon: Monitor },
];

export function AppearanceControl() {
  const { appearance, colors, setAppearance } = useTheme();
  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: colors.muted }]}>Appearance</Text>
      <View style={[styles.row, { backgroundColor: colors.chip, borderColor: colors.line }]}>
        {OPTIONS.map((option) => {
          const on = appearance === option.id;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              onPress={() => setAppearance(option.id)}
              style={[styles.pill, on && { backgroundColor: colors.card }]}
            >
              <option.Icon size={14} color={on ? colors.ink : colors.muted} strokeWidth={1.8} />
              <Text style={[styles.pillText, { color: on ? colors.ink : colors.muted }]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  label: { fontSize: 11, fontWeight: "700", letterSpacing: 1.2, textTransform: "uppercase" },
  row: { flexDirection: "row", borderWidth: 1, borderRadius: 999, padding: 4, gap: 4 },
  pill: { flex: 1, minHeight: 36, borderRadius: 999, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  pillText: { fontSize: 12, fontWeight: "700" },
});
