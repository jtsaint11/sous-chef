import { Pressable, StyleSheet, Text, View } from "react-native";
import { Minus, Plus } from "lucide-react-native";
import { fonts, useTheme } from "./theme";

const PILLS = [0.5, 1, 2, 3] as const;

export function ServingsScale({
  servings,
  scale,
  onChange,
  tone = "page",
}: {
  servings: number;
  scale: number;
  onChange: (scale: number) => void;
  tone?: "page" | "cook";
}) {
  const { colors } = useTheme();
  const cook = tone === "cook";
  const ink = cook ? "#f6efe6" : colors.ink;
  const muted = cook ? "#cbbbaa" : colors.muted;
  const chip = cook ? "rgba(255,255,255,0.1)" : colors.chip;
  const line = cook ? "rgba(255,255,255,0.16)" : colors.line;
  const paper = cook ? "rgba(255,255,255,0.04)" : colors.card;
  const base = servings > 0 ? servings : 0;
  const currentServings = base ? Math.max(1, Math.round(base * scale)) : 0;

  return (
    <View style={[styles.card, { borderColor: line, backgroundColor: paper }]}>
      <View style={styles.row}>
        <View>
          <Text style={[styles.kicker, { color: cook ? "#E65F29" : muted }]}>Servings</Text>
          <Text style={[styles.count, { color: ink }]}>
            {base ? `${currentServings} ${currentServings === 1 ? "serving" : "servings"}` : `${scale}x`}
          </Text>
        </View>
        {base ? (
          <View style={styles.stepper}>
            <Pressable
              accessibilityLabel="Fewer servings"
              onPress={() => onChange(Math.max(0.25, (currentServings - 1) / base))}
              style={[styles.step, { backgroundColor: chip }]}
            >
              <Minus size={16} color={ink} />
            </Pressable>
            <Text style={[styles.stepValue, { color: ink }]}>{currentServings}</Text>
            <Pressable
              accessibilityLabel="More servings"
              onPress={() => onChange(Math.min(12, (currentServings + 1) / base))}
              style={[styles.step, { backgroundColor: chip }]}
            >
              <Plus size={16} color={ink} />
            </Pressable>
          </View>
        ) : null}
      </View>
      <View style={styles.pills}>
        {PILLS.map((pill) => {
          const active = Math.abs(scale - pill) < 0.02;
          return (
            <Pressable
              key={pill}
              onPress={() => onChange(pill)}
              style={[styles.pill, { backgroundColor: active ? (cook ? "#E65F29" : colors.button) : chip }]}
            >
              <Text style={{ color: active ? (cook ? "#fff" : colors.buttonText) : ink, fontWeight: "700" }}>{pill}x</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 18, padding: 12, gap: 12 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  kicker: { fontSize: 11, fontWeight: "700", letterSpacing: 1.4, textTransform: "uppercase" },
  count: { marginTop: 4, fontFamily: fonts.display, fontSize: 24 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 8 },
  step: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  stepValue: { minWidth: 28, textAlign: "center", fontSize: 18, fontWeight: "700" },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
});
