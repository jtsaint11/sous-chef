import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { CalendarDays, ShoppingBag } from "lucide-react-native";
import { api, mediaUrl } from "../../../src/api";
import { useScreenTop } from "../../../src/back-button";
import { CookbookTabs } from "../../../src/cookbook-tabs";
import { CookedItPrompt } from "../../../src/cooked-it-prompt";
import { requestLocalReminderPermission, syncCookTonightReminders } from "../../../src/cook-reminders";
import { fonts, useTheme } from "../../../src/theme";
import { Button } from "../../../src/ui";
import { Image } from "expo-image";

type Weekday = "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat";
type Candidate = { id: string; slug: string; title: string; image: string; servings: number; minutes: number; username: string; own: boolean };
type Dinner = {
  id: string;
  slot: number;
  weekday: Weekday | null;
  servings: number;
  cooked: boolean;
  recipe: { id: string; slug: string; title: string; image: string; servings: number; minutes: number; username: string };
};
type Plan = {
  todayWeekday: Weekday;
  dinners: Dinner[];
  tonight: Dinner | null;
  reminders: { enabled: boolean; time: string; timezone: string };
  reminderNights: { dinnerId: string; date: string; title: string }[];
  candidates: Candidate[];
  grocery?: { message?: string };
};

const DAYS: { id: Weekday | "week"; label: string }[] = [
  { id: "week", label: "This week" },
  { id: "sun", label: "Sun" },
  { id: "mon", label: "Mon" },
  { id: "tue", label: "Tue" },
  { id: "wed", label: "Wed" },
  { id: "thu", label: "Thu" },
  { id: "fri", label: "Fri" },
  { id: "sat", label: "Sat" },
];

function tz() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York";
  } catch {
    return "America/New_York";
  }
}

function dayLabel(day: Weekday | null) {
  if (!day) return "This week";
  return DAYS.find((item) => item.id === day)?.label ?? "This week";
}

export default function WeekScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  const top = useScreenTop();
  const zone = tz();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [picking, setPicking] = useState(false);
  const [swapId, setSwapId] = useState<string | null>(null);
  const [promptId, setPromptId] = useState<string | null>(null);
  const [time, setTime] = useState("17:00");

  const load = useCallback(async () => {
    try {
      const data = await api<Plan>(`/api/mobile/weekly-plan?tz=${encodeURIComponent(zone)}`);
      setPlan(data);
      setTime(data.reminders.time);
      setError("");
      await syncCookTonightReminders(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in to open this week.");
    }
  }, [zone]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const picked = useMemo(() => new Set(plan?.dinners.map((dinner) => dinner.recipe.id) ?? []), [plan]);
  const takenDays = useMemo(() => new Set(plan?.dinners.map((dinner) => dinner.weekday).filter(Boolean) ?? []), [plan]);

  async function send(path: string, init: RequestInit) {
    try {
      const data = await api<Plan>(path, init);
      setPlan(data);
      setError("");
      await syncCookTonightReminders(data);
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update this week.");
      return null;
    }
  }

  async function pickRecipe(candidate: Candidate) {
    const path = swapId
      ? `/api/mobile/weekly-plan/dinners/${swapId}?tz=${encodeURIComponent(zone)}`
      : `/api/mobile/weekly-plan/dinners?tz=${encodeURIComponent(zone)}`;
    const data = await send(path, {
      method: swapId ? "PATCH" : "POST",
      body: JSON.stringify({ recipeId: candidate.id, timezone: zone }),
    });
    if (data) {
      setPicking(false);
      setSwapId(null);
    }
  }

  async function toggleReminders(enabled: boolean) {
    if (enabled) {
      const allowed = await requestLocalReminderPermission();
      if (!allowed) {
        setError("Reminders stay off until notifications are allowed.");
        return;
      }
    }
    await send(`/api/mobile/weekly-plan?tz=${encodeURIComponent(zone)}`, {
      method: "PUT",
      body: JSON.stringify({ enabled, time, timezone: zone }),
    });
  }

  if (!plan) {
    return (
      <View style={[styles.page, { paddingTop: top, paddingHorizontal: 16 }]}>
        <Text style={styles.title}>Cookbook</Text>
        <CookbookTabs current="week" />
        <Text style={styles.error}>{error || "Loading"}</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      <Text style={styles.title}>Cookbook</Text>
      <CookbookTabs current="week" />
      <Text style={styles.kicker}>Sunday ritual</Text>
      <Text style={styles.sectionTitle}>Pick three dinners</Text>
      <Text style={styles.sub}>A quiet plan for the week. Three plates, no more.</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {note ? <Text style={styles.meta}>{note}</Text> : null}

      {plan.tonight ? (
        <View style={styles.tonight}>
          <Text style={styles.kicker}>Cooking tonight</Text>
          <Text style={styles.tonightTitle}>{plan.tonight.recipe.title}</Text>
          <Text style={styles.meta}>
            {plan.tonight.servings} {plan.tonight.servings === 1 ? "serving" : "servings"}
          </Text>
          <View style={styles.row}>
            <Button label="Cook Mode" tone="accent" onPress={() => router.push(`/recipe/${plan.tonight!.recipe.slug}/cook`)} />
            <Button label="Mark cooked" tone="ghost" onPress={() => setPromptId(plan.tonight!.id)} />
          </View>
          {promptId === plan.tonight.id ? (
            <View style={{ marginTop: 12 }}>
              <CookedItPrompt
                recipeId={plan.tonight.recipe.id}
                slug={plan.tonight.recipe.slug}
                title={plan.tonight.recipe.title}
                dinnerId={plan.tonight.id}
                onPrivate={() => void load()}
              />
            </View>
          ) : null}
        </View>
      ) : plan.dinners.some((dinner) => dinner.cooked && dinner.weekday === plan.todayWeekday) ? (
        <View style={styles.tonight}>
          <Text style={styles.kicker}>Cooking tonight</Text>
          <Text style={styles.tonightTitle}>
            {plan.dinners.find((dinner) => dinner.cooked && dinner.weekday === plan.todayWeekday)?.recipe.title}
          </Text>
          <Text style={styles.meta}>Logged privately. The rest of the week can wait.</Text>
        </View>
      ) : null}

      <Text style={styles.section}>The three</Text>
      {[1, 2, 3].map((slot) => {
        const dinner = plan.dinners.find((item) => item.slot === slot);
        return (
          <View key={slot} style={styles.slot}>
            {dinner ? (
              <>
                <Pressable style={styles.dinnerHead} onPress={() => router.push(`/recipe/${dinner.recipe.slug}`)}>
                  {dinner.recipe.image ? <Image source={{ uri: mediaUrl(dinner.recipe.image) }} style={styles.thumb} contentFit="cover" /> : <View style={styles.thumb} />}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dinnerTitle}>{dinner.recipe.title}</Text>
                    <Text style={styles.meta}>
                      {dayLabel(dinner.weekday)}
                      {dinner.cooked ? " · Cooked" : ""}
                    </Text>
                  </View>
                </Pressable>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
                  {DAYS.map((day) => {
                    const active = (dinner.weekday ?? "week") === day.id;
                    const blocked = day.id !== "week" && day.id !== dinner.weekday && takenDays.has(day.id);
                    return (
                      <Pressable
                        key={day.id}
                        disabled={blocked}
                        onPress={() =>
                          void send(`/api/mobile/weekly-plan/dinners/${dinner.id}?tz=${encodeURIComponent(zone)}`, {
                            method: "PATCH",
                            body: JSON.stringify({ weekday: day.id === "week" ? null : day.id, timezone: zone }),
                          })
                        }
                        style={[styles.pill, active && styles.pillOn, blocked && { opacity: 0.4 }]}
                      >
                        <Text style={[styles.pillText, active && styles.pillTextOn]}>{day.label}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                <View style={styles.row}>
                  <Text style={styles.meta}>Servings</Text>
                  <TextInput
                    style={styles.servings}
                    keyboardType="number-pad"
                    defaultValue={String(dinner.servings)}
                    onEndEditing={(event) => {
                      const next = Number(event.nativeEvent.text);
                      if (next && next !== dinner.servings) {
                        void send(`/api/mobile/weekly-plan/dinners/${dinner.id}?tz=${encodeURIComponent(zone)}`, {
                          method: "PATCH",
                          body: JSON.stringify({ servings: next, timezone: zone }),
                        });
                      }
                    }}
                  />
                </View>
                <View style={styles.actions}>
                  <Pressable onPress={() => router.push(`/recipe/${dinner.recipe.slug}/cook`)}>
                    <Text style={styles.link}>Cook Mode</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setSwapId(dinner.id);
                      setPicking(true);
                    }}
                  >
                    <Text style={styles.link}>Swap</Text>
                  </Pressable>
                  {!dinner.cooked ? (
                    <Pressable onPress={() => setPromptId(dinner.id)}>
                      <Text style={styles.link}>Mark cooked</Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    onPress={() =>
                      void send(`/api/mobile/weekly-plan/dinners/${dinner.id}?tz=${encodeURIComponent(zone)}`, { method: "DELETE" })
                    }
                  >
                    <Text style={styles.muted}>Remove</Text>
                  </Pressable>
                </View>
                {promptId === dinner.id ? (
                  <View style={{ marginTop: 12 }}>
                    <CookedItPrompt
                      recipeId={dinner.recipe.id}
                      slug={dinner.recipe.slug}
                      title={dinner.recipe.title}
                      dinnerId={dinner.id}
                      onPrivate={() => void load()}
                    />
                  </View>
                ) : null}
              </>
            ) : (
              <Pressable
                style={styles.emptySlot}
                onPress={() => {
                  setSwapId(null);
                  setPicking(true);
                }}
              >
                <View>
                  <Text style={styles.dinnerTitle}>Dinner {slot}</Text>
                  <Text style={styles.meta}>Choose from your cookbook</Text>
                </View>
                <CalendarDays size={20} color={colors.accent} />
              </Pressable>
            )}
          </View>
        );
      })}

      <View style={{ marginTop: 16, gap: 10 }}>
        <Button
          label="Add week to Grocery List"
          tone="accent"
          onPress={() => {
            void send(`/api/mobile/weekly-plan/grocery?tz=${encodeURIComponent(zone)}`, { method: "POST" }).then((data) => {
              if (data) setNote(data.grocery?.message || "Added this week's dinners to the grocery list.");
            });
          }}
        />
        <Pressable style={styles.groceryLink} onPress={() => router.replace("/cookbook/grocery")}>
          <ShoppingBag size={16} color={colors.ink} />
          <Text style={styles.groceryText}>Open Grocery List</Text>
        </Pressable>
      </View>

      {picking ? (
        <View style={styles.picker}>
          <View style={styles.dinnerHead}>
            <Text style={styles.section}>{swapId ? "Swap this dinner" : "From your cookbook"}</Text>
            <Pressable onPress={() => { setPicking(false); setSwapId(null); }}>
              <Text style={styles.muted}>Close</Text>
            </Pressable>
          </View>
          {plan.candidates.length === 0 ? (
            <View style={{ gap: 10 }}>
              <Text style={styles.sub}>Save a recipe, or write one of your own, and it will be ready to pick.</Text>
              <Button label="Explore Discovery" onPress={() => router.push("/search")} />
            </View>
          ) : (
            plan.candidates.map((candidate) => {
              const taken = picked.has(candidate.id) && plan.dinners.find((dinner) => dinner.id === swapId)?.recipe.id !== candidate.id;
              return (
                <Pressable key={candidate.id} disabled={taken} style={[styles.candidate, taken && { opacity: 0.45 }]} onPress={() => void pickRecipe(candidate)}>
                  {candidate.image ? <Image source={{ uri: mediaUrl(candidate.image) }} style={styles.thumb} contentFit="cover" /> : <View style={styles.thumb} />}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dinnerTitle}>{candidate.title}</Text>
                    <Text style={styles.meta}>
                      @{candidate.username}
                      {candidate.own ? " · yours" : ""}
                      {taken ? " · already picked" : ""}
                    </Text>
                  </View>
                </Pressable>
              );
            })
          )}
        </View>
      ) : null}

      <View style={styles.reminders}>
        <Text style={styles.kicker}>Optional</Text>
        <Text style={styles.section}>Cook-tonight reminders</Text>
        <Text style={styles.sub}>Off unless you ask. A reminder only fires on nights you assigned a dinner.</Text>
        <View style={styles.switchRow}>
          <Text style={styles.dinnerTitle}>{plan.reminders.enabled ? "Reminders on" : "Reminders off"}</Text>
          <Switch value={plan.reminders.enabled} onValueChange={(value) => void toggleReminders(value)} />
        </View>
        <View style={styles.switchRow}>
          <Text style={styles.meta}>Time</Text>
          <TextInput
            style={styles.time}
            value={time}
            onChangeText={setTime}
            onEndEditing={() => {
              if (!plan.reminders.enabled) return;
              void send(`/api/mobile/weekly-plan?tz=${encodeURIComponent(zone)}`, {
                method: "PUT",
                body: JSON.stringify({ enabled: true, time, timezone: zone }),
              });
            }}
            placeholder="17:00"
            placeholderTextColor={colors.muted}
          />
        </View>
      </View>
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.paper },
    content: { padding: 16, paddingBottom: 48 },
    kicker: { marginTop: 8, color: colors.accent, fontSize: 11, fontWeight: "700", letterSpacing: 1.4, textTransform: "uppercase" },
    title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink, marginTop: 4 },
    sectionTitle: { fontFamily: fonts.display, fontSize: 32, color: colors.ink, marginTop: 16 },
    sub: { marginTop: 4, fontFamily: fonts.displayItalic, fontSize: 16, color: colors.muted },
    error: { color: colors.accent, marginTop: 8 },
    meta: { color: colors.muted, marginTop: 4, fontSize: 13 },
    tonight: { marginTop: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 22, padding: 16 },
    tonightTitle: { marginTop: 6, fontFamily: fonts.display, fontSize: 28, color: colors.ink },
    section: { marginTop: 22, fontFamily: fonts.display, fontSize: 28, color: colors.ink },
    slot: { marginTop: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 18, padding: 12 },
    dinnerHead: { flexDirection: "row", alignItems: "center", gap: 10 },
    thumb: { width: 56, height: 56, borderRadius: 12, backgroundColor: colors.chip },
    dinnerTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.ink },
    pills: { gap: 8, paddingVertical: 10 },
    pill: { backgroundColor: colors.chip, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
    pillOn: { backgroundColor: colors.button },
    pillText: { color: colors.ink, fontWeight: "600", fontSize: 12 },
    pillTextOn: { color: colors.buttonText },
    row: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8, flexWrap: "wrap" },
    servings: { width: 64, backgroundColor: colors.chip, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, color: colors.ink },
    actions: { marginTop: 10, flexDirection: "row", flexWrap: "wrap", gap: 14 },
    link: { color: colors.accent, fontWeight: "600" },
    muted: { color: colors.muted, fontWeight: "600" },
    emptySlot: { minHeight: 72, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    groceryLink: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.chip, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
    groceryText: { color: colors.ink, fontWeight: "700" },
    picker: { marginTop: 18, gap: 8 },
    candidate: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 8, backgroundColor: colors.card },
    reminders: { marginTop: 22, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 22, padding: 16 },
    switchRow: { marginTop: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    time: { width: 88, backgroundColor: colors.chip, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, color: colors.ink, textAlign: "center" },
  });
}
