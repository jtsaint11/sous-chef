import { Check } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { hapticLight } from "./haptics";
import { groupedIngredients, ingredientParts, scaleIngredient } from "./quantity";

type Item = { amount: string; unit: string; name: string; note: string; group?: string };

export function CookIngredients({ items, scale }: { items: Item[]; scale: number }) {
  const [checked, setChecked] = useState<boolean[]>(() => items.map(() => false));
  const scaled = items.map((item) => scaleIngredient(item, scale));
  const groups = groupedIngredients(scaled);

  return (
    <View style={styles.wrap}>
      {groups.map((group, groupIndex) => {
        const offset = groups.slice(0, groupIndex).reduce((sum, entry) => sum + entry.items.length, 0);
        return (
          <View key={`${group.name}-${groupIndex}`} style={styles.card}>
            {group.name ? <Text style={styles.group}>{group.name}</Text> : null}
            {group.items.map((item, itemOffset) => {
              const itemIndex = offset + itemOffset;
              const on = checked[itemIndex] ?? false;
              const parts = ingredientParts(item);
              return (
                <Pressable
                  key={`${item.name}-${itemIndex}`}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  onPress={() => {
                    hapticLight();
                    setChecked((rows) => rows.map((value, index) => (index === itemIndex ? !value : value)));
                  }}
                  style={({ pressed }) => [styles.row, itemOffset > 0 || group.name ? styles.rowBorder : null, pressed && styles.pressed]}
                >
                  <View style={[styles.check, on && styles.checkOn]}>{on ? <Check size={13} color="#FFFFFF" /> : null}</View>
                  <Text style={[styles.qty, on && styles.done]}>{parts.qty || "—"}</Text>
                  <View style={styles.copy}>
                    <Text style={[styles.name, on && styles.done]}>{parts.name}</Text>
                    {parts.note ? <Text style={[styles.note, on && styles.noteDone]}>{parts.note}</Text> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 22, gap: 14 },
  card: { borderRadius: 20, overflow: "hidden", borderWidth: 1, borderColor: "rgba(255,255,255,0.10)", backgroundColor: "rgba(255,255,255,0.04)" },
  group: { color: "#E65F29", letterSpacing: 1.6, textTransform: "uppercase", fontSize: 12, fontWeight: "700", paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "rgba(255,255,255,0.10)" },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingHorizontal: 14, paddingVertical: 13 },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "rgba(255,255,255,0.10)" },
  pressed: { backgroundColor: "rgba(255,255,255,0.06)", transform: [{ scale: 0.985 }] },
  check: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: "rgba(246,239,230,0.35)", alignItems: "center", justifyContent: "center", marginTop: 2 },
  checkOn: { backgroundColor: "#E65F29", borderColor: "#E65F29" },
  qty: { minWidth: 72, color: "#E65F29", fontWeight: "700", fontSize: 15, paddingTop: 2, fontVariant: ["tabular-nums"] },
  copy: { flex: 1, minWidth: 0 },
  name: { color: "#f6efe6", fontSize: 17, lineHeight: 22 },
  note: { marginTop: 2, color: "#cbbbaa", fontSize: 13, lineHeight: 18 },
  done: { color: "#cbbbaa", textDecorationLine: "line-through" },
  noteDone: { color: "#8d8176", textDecorationLine: "line-through" },
});
