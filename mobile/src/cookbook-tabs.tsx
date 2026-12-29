import { useRouter } from "expo-router";
import { CalendarDays, ShoppingBag } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { OpenBookIcon } from "./save-book";
import { useTheme } from "./theme";

const TABS = [
  { id: "recipes", label: "Recipes", href: "/cookbook" },
  { id: "week", label: "This week", href: "/cookbook/week" },
  { id: "grocery", label: "Grocery", href: "/cookbook/grocery" },
] as const;

export function CookbookTabs({ current }: { current: "recipes" | "week" | "grocery" }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();

  return (
    <View style={styles.row}>
      {TABS.map((tab) => {
        const active = tab.id === current;
        const color = active ? colors.ink : colors.muted;
        return (
          <Pressable
            key={tab.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (!active) router.replace(tab.href);
            }}
            style={[styles.tab, active && styles.tabOn]}
          >
            {tab.id === "recipes" ? <OpenBookIcon color={color} size={14} filled={active} /> : null}
            {tab.id === "week" ? <CalendarDays size={14} color={color} /> : null}
            {tab.id === "grocery" ? <ShoppingBag size={14} color={color} /> : null}
            <Text style={[styles.label, active && styles.labelOn]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    row: { marginTop: 14, flexDirection: "row", backgroundColor: colors.chip, borderRadius: 999, padding: 3, gap: 2 },
    tab: { flex: 1, minHeight: 36, borderRadius: 999, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 8 },
    tabOn: { backgroundColor: colors.card },
    label: { color: colors.muted, fontWeight: "600", fontSize: 13 },
    labelOn: { color: colors.ink },
  });
}
