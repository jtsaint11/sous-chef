import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ListRenderItemInfo,
} from "react-native";
import { formatCookTime, joinCookMinutes, MAX_COOK_HOURS, splitCookMinutes } from "./cook-time";
import { fonts, useTheme } from "./theme";

const ITEM = 44;
const WHEEL = 220;
const HOURS = Array.from({ length: MAX_COOK_HOURS + 1 }, (_, index) => index);
const MINUTES = Array.from({ length: 60 }, (_, index) => index);

export function TimeDialField({
  label,
  minutes,
  onChange,
}: {
  label: string;
  minutes: number;
  onChange: (minutes: number) => void;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const display = formatCookTime(minutes);

  return (
    <>
      <Pressable
        onPress={() => {
          void Haptics.selectionAsync();
          setOpen(true);
        }}
        style={[styles.field, { backgroundColor: colors.chip }]}
      >
        <View style={{ flex: 1 }}>
          <Text style={[styles.fieldLabel, { color: colors.ink }]}>{label}</Text>
        </View>
        <Text numberOfLines={1} style={[styles.fieldValue, { color: minutes > 0 ? colors.ink : colors.muted, fontFamily: fonts.display }]}>{display}</Text>
      </Pressable>
      <TimeDialSheet
        open={open}
        label={label}
        minutes={minutes}
        onClose={() => setOpen(false)}
        onChange={(next) => {
          onChange(next);
          setOpen(false);
        }}
      />
    </>
  );
}

function TimeDialSheet({
  open,
  label,
  minutes,
  onClose,
  onChange,
}: {
  open: boolean;
  label: string;
  minutes: number;
  onClose: () => void;
  onChange: (minutes: number) => void;
}) {
  const { colors } = useTheme();
  const start = splitCookMinutes(minutes);
  const [hours, setHours] = useState(start.hours);
  const [mins, setMins] = useState(start.minutes);
  const total = joinCookMinutes(hours, mins);

  useEffect(() => {
    if (!open) return;
    const next = splitCookMinutes(minutes);
    setHours(next.hours);
    setMins(next.minutes);
  }, [open, minutes]);

  return (
    <Modal visible={open} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: colors.card }]} onPress={() => undefined}>
          <View style={styles.sheetHead}>
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                onChange(0);
              }}
            >
              <Text style={[styles.action, { color: colors.muted }]}>Clear</Text>
            </Pressable>
            <Text style={[styles.sheetTitle, { color: colors.ink, fontFamily: fonts.display }]}>{label}</Text>
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                onChange(total);
              }}
            >
              <Text style={[styles.action, { color: colors.accent }]}>Done</Text>
            </Pressable>
          </View>
          <Text style={[styles.preview, { color: colors.ink, fontFamily: fonts.display }]}>{formatCookTime(total)}</Text>
          <View style={[styles.wheels, { backgroundColor: colors.chip }]}>
            <View pointerEvents="none" style={[styles.band, { borderColor: colors.line, backgroundColor: colors.card }]} />
            <WheelColumn
              label="Hours"
              items={HOURS}
              value={hours}
              format={(item) => `${item} hr`}
              onChange={(next) => {
                setHours(next);
                if (next >= MAX_COOK_HOURS) setMins(0);
              }}
            />
            <WheelColumn
              label="Minutes"
              items={MINUTES}
              value={hours >= MAX_COOK_HOURS ? 0 : mins}
              format={(item) => `${item} min`}
              onChange={(next) => setMins(hours >= MAX_COOK_HOURS ? 0 : next)}
            />
          </View>
          <Text style={[styles.help, { color: colors.muted }]}>Spin the wheels, or tap a value such as 15 min or 30 min.</Text>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function WheelColumn({
  label,
  items,
  value,
  format,
  onChange,
}: {
  label: string;
  items: number[];
  value: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}) {
  const { colors } = useTheme();
  const list = useRef<FlatList<number>>(null);
  const last = useRef(value);
  const offset = useRef(value * ITEM);
  const data = useMemo(() => items, [items]);

  useEffect(() => {
    last.current = value;
    const target = value * ITEM;
    if (Math.abs(offset.current - target) <= ITEM / 2) return;
    offset.current = target;
    list.current?.scrollToOffset({ offset: target, animated: true });
  }, [value]);

  function indexFrom(event: NativeSyntheticEvent<NativeScrollEvent>) {
    return Math.max(0, Math.min(items.length - 1, Math.round(event.nativeEvent.contentOffset.y / ITEM)));
  }

  function select(index: number, haptic: boolean) {
    const next = items[index] ?? 0;
    if (next === last.current) return;
    last.current = next;
    if (haptic) void Haptics.selectionAsync();
    onChange(next);
  }

  function renderItem({ item, index }: ListRenderItemInfo<number>) {
    const on = item === value;
    return (
      <Pressable
        onPress={() => {
          void Haptics.selectionAsync();
          onChange(item);
          list.current?.scrollToOffset({ offset: index * ITEM, animated: true });
        }}
        style={styles.item}
      >
        <Text style={[styles.itemText, { color: on ? colors.ink : colors.muted, fontWeight: on ? "700" : "500" }]}>{format(item)}</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.column}>
      <Text style={styles.sr}>{label}</Text>
      <FlatList
        ref={list}
        data={data}
        keyExtractor={(item) => String(item)}
        renderItem={renderItem}
        getItemLayout={(_, index) => ({ length: ITEM, offset: ITEM * 2 + ITEM * index, index })}
        initialScrollIndex={Math.max(0, Math.min(items.length - 1, value))}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM}
        decelerationRate="fast"
        nestedScrollEnabled
        ListHeaderComponent={<View style={{ height: ITEM * 2 }} />}
        ListFooterComponent={<View style={{ height: ITEM * 2 }} />}
        onScroll={(event) => {
          offset.current = event.nativeEvent.contentOffset.y;
          select(indexFrom(event), true);
        }}
        scrollEventThrottle={16}
        onMomentumScrollEnd={(event) => {
          const index = indexFrom(event);
          select(index, true);
          list.current?.scrollToOffset({ offset: index * ITEM, animated: true });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 12 },
  fieldLabel: { fontSize: 15, fontWeight: "700" },
  fieldValue: { fontSize: 24 },
  scrim: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 16, paddingBottom: 28 },
  sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sheetTitle: { fontSize: 24 },
  action: { fontSize: 15, fontWeight: "700" },
  preview: { marginTop: 10, marginBottom: 12, textAlign: "center", fontSize: 32 },
  wheels: { height: WHEEL, borderRadius: 22, overflow: "hidden", flexDirection: "row" },
  band: { position: "absolute", left: 12, right: 12, top: (WHEEL - ITEM) / 2, height: ITEM, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, zIndex: 2 },
  help: { marginTop: 12, textAlign: "center", fontSize: 12, lineHeight: 16 },
  column: { flex: 1, height: WHEEL },
  item: { height: ITEM, alignItems: "center", justifyContent: "center" },
  itemText: { fontSize: 18 },
  sr: { position: "absolute", width: 1, height: 1, opacity: 0 },
});
