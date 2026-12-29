import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import {
  Archive,
  Beef,
  Check,
  Croissant,
  FlaskConical,
  Leaf,
  Milk,
  Package,
  ShoppingBag,
  Snowflake,
} from "lucide-react-native";
import { api } from "../../../src/api";
import { useScreenTop } from "../../../src/back-button";
import { CookbookTabs } from "../../../src/cookbook-tabs";
import { fonts, useTheme } from "../../../src/theme";
import { Button } from "../../../src/ui";

type GroceryItem = {
  id: string;
  ingredientName: string;
  quantity: string;
  unit: string;
  aisle: string;
  checked: boolean;
  sourceRecipeIds: string[];
  sourceRecipeTitles: string[];
};

type GroceryList = {
  items: GroceryItem[];
  groups: { aisle: string; items: GroceryItem[] }[];
  checked: GroceryItem[];
  sources: { id: string; title: string }[];
};

const ICONS: Record<string, typeof Leaf> = {
  Produce: Leaf,
  "Meat & Seafood": Beef,
  "Dairy & Eggs": Milk,
  Pantry: Archive,
  Bakery: Croissant,
  "Spices & Condiments": FlaskConical,
  Frozen: Snowflake,
  Other: Package,
};

function line(item: GroceryItem) {
  const qty = [item.quantity, item.unit].filter(Boolean).join(" ");
  return `${qty ? `${qty} ` : ""}${item.ingredientName}`;
}

export default function GroceryScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  const top = useScreenTop();
  const [list, setList] = useState<GroceryList | null>(null);
  const [draft, setDraft] = useState("");
  const [source, setSource] = useState("all");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api<GroceryList>("/api/mobile/grocery-list");
      setList(data);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in to open the grocery list.");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const visible = useMemo(() => {
    if (!list) return null;
    if (source === "all") return list;
    const match = (item: GroceryItem) => item.sourceRecipeIds.includes(source);
    return {
      ...list,
      groups: list.groups.map((group) => ({ ...group, items: group.items.filter(match) })).filter((group) => group.items.length),
      checked: list.checked.filter(match),
    };
  }, [list, source]);

  async function send(path: string, init: RequestInit) {
    try {
      const data = await api<GroceryList>(path, init);
      setList(data);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the list.");
    }
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      <Text style={styles.title}>Cookbook</Text>
      <CookbookTabs current="grocery" />
      <Text style={styles.kicker}>Kitchen list</Text>
      <Text style={styles.sectionTitle}>Grocery</Text>
      <Text style={styles.sub}>Aisles first, recipes attached, nothing extra in the cart.</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.addRow}>
        <TextInput
          style={styles.input}
          placeholder="Add olive oil or 2 avocados"
          placeholderTextColor={colors.muted}
          value={draft}
          onChangeText={setDraft}
        />
        <Button
          label="Add"
          onPress={() => {
            const text = draft.trim();
            if (!text) return;
            void send("/api/mobile/grocery-list/items", { method: "POST", body: JSON.stringify({ text }) }).then(() => setDraft(""));
          }}
        />
      </View>
      {list?.sources.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
          <Pressable onPress={() => setSource("all")} style={[styles.pill, source === "all" && styles.pillOn]}>
            <Text style={[styles.pillText, source === "all" && styles.pillTextOn]}>All recipes</Text>
          </Pressable>
          {list.sources.map((item) => (
            <Pressable key={item.id} onPress={() => setSource(item.id)} style={[styles.pill, source === item.id && styles.pillOn]}>
              <Text style={[styles.pillText, source === item.id && styles.pillTextOn]}>{item.title}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      {!list || list.items.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <ShoppingBag color={colors.accent} size={24} />
          </View>
          <Text style={styles.emptyTitle}>The list is clear</Text>
          <Text style={styles.sub}>Add a recipe from Cookbook or Discovery and the aisles fill themselves.</Text>
          <Button label="Open Cookbook" onPress={() => router.push("/(tabs)/cookbook")} />
          <Button label="Explore Discovery" tone="ghost" onPress={() => router.push("/search")} />
        </View>
      ) : (
        <View style={{ gap: 16, marginTop: 18 }}>
          {visible?.groups.map((group) => {
            const Icon = ICONS[group.aisle] ?? Package;
            return (
              <View key={group.aisle} style={styles.card}>
                <View style={styles.cardHead}>
                  <Icon size={18} color={colors.accent} strokeWidth={1.8} />
                  <Text style={styles.cardTitle}>{group.aisle}</Text>
                  <Text style={styles.meta}>{group.items.length}</Text>
                </View>
                {group.items.map((item) => (
                  <GroceryRow
                    key={item.id}
                    item={item}
                    colors={colors}
                    onToggle={() =>
                      void send(`/api/mobile/grocery-list/items/${item.id}`, { method: "PATCH", body: JSON.stringify({ checked: true }) })
                    }
                    onDelete={() => void send(`/api/mobile/grocery-list/items/${item.id}`, { method: "DELETE" })}
                  />
                ))}
              </View>
            );
          })}
          {visible?.checked.length ? (
            <View style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={styles.cardTitle}>Checked</Text>
                <Pressable onPress={() => void send("/api/mobile/grocery-list/checked", { method: "DELETE" })}>
                  <Text style={styles.link}>Clear Checked</Text>
                </Pressable>
              </View>
              {visible.checked.map((item) => (
                <GroceryRow
                  key={item.id}
                  item={item}
                  colors={colors}
                  onToggle={() =>
                    void send(`/api/mobile/grocery-list/items/${item.id}`, { method: "PATCH", body: JSON.stringify({ checked: false }) })
                  }
                  onDelete={() => void send(`/api/mobile/grocery-list/items/${item.id}`, { method: "DELETE" })}
                />
              ))}
            </View>
          ) : null}
          <Pressable onPress={() => void send("/api/mobile/grocery-list/all", { method: "DELETE" })}>
            <Text style={styles.clear}>Clear All</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

function GroceryRow({
  item,
  colors,
  onToggle,
  onDelete,
}: {
  item: GroceryItem;
  colors: ReturnType<typeof useTheme>["colors"];
  onToggle: () => void;
  onDelete: () => void;
}) {
  return (
    <View style={{ flexDirection: "row", gap: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line }}>
      <Pressable
        onPress={onToggle}
        style={{
          width: 22,
          height: 22,
          borderRadius: 6,
          borderWidth: 1,
          borderColor: item.checked ? colors.accent : colors.line,
          backgroundColor: item.checked ? colors.accent : colors.paper,
          alignItems: "center",
          justifyContent: "center",
          marginTop: 2,
        }}
      >
        {item.checked ? <Check size={12} color="#fff" /> : null}
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={{ color: item.checked ? colors.muted : colors.ink, fontSize: 17, textDecorationLine: item.checked ? "line-through" : "none" }}>
          {line(item)}
        </Text>
        {item.sourceRecipeTitles.length ? <Text style={{ color: colors.muted, fontSize: 12, marginTop: 3 }}>{item.sourceRecipeTitles.join(" · ")}</Text> : null}
      </View>
      <Pressable onPress={onDelete}>
        <Text style={{ color: colors.muted, fontWeight: "600", fontSize: 12 }}>Remove</Text>
      </Pressable>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.paper },
    content: { padding: 16, paddingBottom: 48 },
    kicker: { marginTop: 8, color: colors.muted, letterSpacing: 1.4, textTransform: "uppercase", fontSize: 11, fontWeight: "700" },
    title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink },
    sectionTitle: { marginTop: 16, fontFamily: fonts.display, fontSize: 32, color: colors.ink },
    sub: { marginTop: 4, fontFamily: fonts.displayItalic, fontSize: 16, color: colors.muted },
    error: { color: colors.accent, marginTop: 8 },
    addRow: { flexDirection: "row", gap: 8, marginTop: 16, alignItems: "center" },
    input: { flex: 1, backgroundColor: colors.chip, borderRadius: 14, padding: 12, color: colors.ink },
    pills: { gap: 8, paddingVertical: 14 },
    pill: { backgroundColor: colors.chip, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
    pillOn: { backgroundColor: colors.button },
    pillText: { color: colors.ink, fontWeight: "600" },
    pillTextOn: { color: colors.buttonText },
    empty: { marginTop: 24, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 22, padding: 22, gap: 10, alignItems: "center" },
    emptyIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
    emptyTitle: { fontFamily: fonts.display, fontSize: 28, color: colors.ink, textAlign: "center" },
    card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 18, padding: 14 },
    cardHead: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
    cardTitle: { flex: 1, fontFamily: fonts.display, fontSize: 24, color: colors.ink },
    meta: { color: colors.muted },
    link: { color: colors.accent, fontWeight: "700" },
    clear: { color: colors.muted, fontWeight: "700", textAlign: "right" },
  });
}
