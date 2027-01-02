import { MoreHorizontal } from "lucide-react-native";
import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { hapticLight, hapticSelect, hapticWarning } from "./haptics";
import { useTheme, fonts } from "./theme";

export type OverflowItem = {
  label: string;
  onPress: () => void;
  danger?: boolean;
};

export function OverflowMenu({
  label,
  items,
  iconColor,
}: {
  label: string;
  items: OverflowItem[];
  iconColor?: string;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [open, setOpen] = useState(false);

  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { hapticLight(); setOpen(true); }} style={styles.trigger}>
        <MoreHorizontal size={20} color={iconColor ?? colors.ink} />
      </Pressable>
      <Modal visible={open} animationType="fade" transparent onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.scrim} onPress={() => setOpen(false)}>
          <View style={styles.sheet}>
            {items.map((item) => (
              <Pressable
                key={item.label}
                accessibilityRole="button"
                onPress={() => {
                  if (item.danger) hapticWarning();
                  else hapticSelect();
                  setOpen(false);
                  item.onPress();
                }}
                style={styles.row}
              >
                <Text style={[styles.rowText, item.danger ? { color: colors.accent } : null]}>{item.label}</Text>
              </Pressable>
            ))}
            <Pressable accessibilityRole="button" onPress={() => setOpen(false)} style={styles.row}>
              <Text style={styles.cancel}>Cancel</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    trigger: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
    scrim: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(20,20,19,0.35)" },
    sheet: { backgroundColor: colors.paper, paddingHorizontal: 8, paddingTop: 8, paddingBottom: 28 },
    row: { paddingHorizontal: 16, paddingVertical: 14 },
    rowText: { color: colors.ink, fontSize: 16, fontWeight: "600", fontFamily: fonts.display },
    cancel: { color: colors.muted, fontSize: 16, fontWeight: "600", textAlign: "center" },
  });
}
