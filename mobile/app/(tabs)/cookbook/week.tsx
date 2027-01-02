import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { CalendarDays, Check, Plus, Search, ShoppingBag, Trash2 } from "lucide-react-native";
import { api, mediaUrl } from "../../../src/api";
import { useScreenTop } from "../../../src/back-button";
import { CookbookTabs } from "../../../src/cookbook-tabs";
import { CookedItPrompt } from "../../../src/cooked-it-prompt";
import { requestLocalReminderPermission, syncCookTonightReminders } from "../../../src/cook-reminders";
import { fonts, useTheme } from "../../../src/theme";
import { Button } from "../../../src/ui";
import { Image } from "expo-image";

type Weekday = "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat";
type MealType = "breakfast" | "lunch" | "dinner" | "snack" | "prep" | "custom";
type Candidate = { id: string; slug: string; title: string; image: string; servings: number; minutes: number; username: string; own: boolean };
type Meal = {
  id: string;
  slot: number;
  weekday: Weekday | null;
  mealType: MealType;
  customMealType: string;
  mealLabel: string;
  servings: number;
  cooked: boolean;
  title: string;
  note: string;
  recipe: { id: string; slug: string; title: string; image: string; servings: number; minutes: number; username: string } | null;
};
type Plan = {
  todayWeekday: Weekday;
  meals?: Meal[];
  dinners: Meal[];
  tonight: Meal | null;
  reminders: { enabled: boolean; time: string; timezone: string };
  reminderNights: { dinnerId: string; date: string; title: string }[];
  candidates: Candidate[];
  grocery?: { message?: string };
};

const DAYS: { id: Weekday | "anytime"; label: string; full: string }[] = [
  { id: "sun", label: "Sun", full: "Sunday" },
  { id: "mon", label: "Mon", full: "Monday" },
  { id: "tue", label: "Tue", full: "Tuesday" },
  { id: "wed", label: "Wed", full: "Wednesday" },
  { id: "thu", label: "Thu", full: "Thursday" },
  { id: "fri", label: "Fri", full: "Friday" },
  { id: "sat", label: "Sat", full: "Saturday" },
  { id: "anytime", label: "Anytime", full: "Anytime" },
];

const MEAL_TYPES: { id: MealType; label: string }[] = [
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "dinner", label: "Dinner" },
  { id: "snack", label: "Snack" },
  { id: "prep", label: "Meal Prep" },
  { id: "custom", label: "Custom" },
];

type Draft = {
  source: "recipe" | "custom";
  recipeId: string;
  title: string;
  note: string;
  weekday: Weekday | "anytime";
  mealType: MealType;
  customMealType: string;
};

const EMPTY_DRAFT: Draft = {
  source: "recipe",
  recipeId: "",
  title: "",
  note: "",
  weekday: "anytime",
  mealType: "dinner",
  customMealType: "",
};

function tz() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York";
  } catch {
    return "America/New_York";
  }
}

function mealsOf(plan: Plan) {
  return plan.meals ?? plan.dinners ?? [];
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
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [promptId, setPromptId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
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

  const meals = useMemo(() => (plan ? mealsOf(plan) : []), [plan]);
  const grouped = useMemo(() => {
    return DAYS.map((day) => ({
      ...day,
      meals: meals.filter((meal) => (day.id === "anytime" ? !meal.weekday : meal.weekday === day.id)),
    }));
  }, [meals]);
  const candidates = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = plan?.candidates ?? [];
    if (!needle) return list;
    return list.filter((candidate) => `${candidate.title} ${candidate.username}`.toLowerCase().includes(needle));
  }, [plan, query]);

  async function send(path: string, init: RequestInit) {
    try {
      let data: Plan;
      try {
        data = await api<Plan>(path, init);
      } catch (err) {
        const missingRoute = Boolean(err && typeof err === "object" && "missingRoute" in err && (err as { missingRoute?: boolean }).missingRoute);
        const mealsPath = path.includes("/api/mobile/weekly-plan/meals") && !path.includes("/grocery");
        if (!missingRoute || !mealsPath) throw err;
        data = await api<Plan>(path.replace("/api/mobile/weekly-plan/meals", "/api/mobile/weekly-plan/dinners"), init);
      }
      setPlan(data);
      setError("");
      await syncCookTonightReminders(data);
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update this week.");
      return null;
    }
  }

  function openAdd(weekday: Weekday | "anytime" = "anytime") {
    setEditingId(null);
    setDraft({ ...EMPTY_DRAFT, weekday });
    setQuery("");
    setAdding(true);
  }

  function openEdit(meal: Meal) {
    setAdding(false);
    setEditingId(meal.id);
    setDraft({
      source: meal.recipe ? "recipe" : "custom",
      recipeId: meal.recipe?.id ?? "",
      title: meal.recipe ? "" : meal.title,
      note: meal.note,
      weekday: meal.weekday ?? "anytime",
      mealType: meal.mealType,
      customMealType: meal.customMealType,
    });
    setQuery("");
  }

  async function saveDraft() {
    if (draft.source === "recipe" && !draft.recipeId) {
      setError("Choose a recipe from your cookbook.");
      return;
    }
    if (draft.source === "custom" && !draft.title.trim()) {
      setError("Add a meal title.");
      return;
    }
    if (draft.mealType === "custom" && !draft.customMealType.trim()) {
      setError("Name that custom meal type.");
      return;
    }
    const selected = (plan?.candidates ?? []).find((candidate) => candidate.id === draft.recipeId || candidate.slug === draft.recipeId);
    const payload = {
      recipeId: draft.source === "recipe" ? draft.recipeId : null,
      slug: draft.source === "recipe" ? selected?.slug : undefined,
      title: draft.source === "custom" ? draft.title : undefined,
      note: draft.note,
      weekday: draft.weekday === "anytime" ? null : draft.weekday,
      mealType: draft.mealType,
      customMealType: draft.mealType === "custom" ? draft.customMealType : "",
      timezone: zone,
    };
    const path = editingId
      ? `/api/mobile/weekly-plan/meals/${editingId}?tz=${encodeURIComponent(zone)}`
      : `/api/mobile/weekly-plan/meals?tz=${encodeURIComponent(zone)}`;
    const data = await send(path, {
      method: editingId ? "PATCH" : "POST",
      body: JSON.stringify(payload),
    });
    if (data) {
      setAdding(false);
      setEditingId(null);
      setDraft(EMPTY_DRAFT);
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
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>This week</Text>
        <Text style={styles.meta}>
          {meals.length} {meals.length === 1 ? "meal" : "meals"}
        </Text>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {note ? <Text style={styles.meta}>{note}</Text> : null}

      {plan.tonight ? (
        <View style={styles.tonight}>
          <Text style={styles.mealType}>Today · {plan.tonight.mealLabel}</Text>
          <Text style={styles.tonightTitle}>{plan.tonight.title}</Text>
          <View style={styles.row}>
            {plan.tonight.recipe ? (
              <Button label="Cook Mode" tone="accent" onPress={() => router.push(`/recipe/${plan.tonight!.recipe!.slug}/cook`)} />
            ) : null}
            <Button
              label="Mark cooked"
              tone="ghost"
              onPress={() => {
                if (plan.tonight?.recipe) setPromptId(plan.tonight.id);
                else {
                  void send(`/api/mobile/weekly-plan/cooked?tz=${encodeURIComponent(zone)}`, {
                    method: "POST",
                    body: JSON.stringify({ mealId: plan.tonight!.id, dinnerId: plan.tonight!.id, timezone: zone }),
                  });
                }
              }}
            />
          </View>
          {promptId === plan.tonight.id && plan.tonight.recipe ? (
            <View style={{ marginTop: 12 }}>
              <CookedItPrompt
                recipeId={plan.tonight.recipe.id}
                slug={plan.tonight.recipe.slug}
                title={plan.tonight.title}
                dinnerId={plan.tonight.id}
                onPrivate={() => void load()}
              />
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.actionsTop}>
        <Button label="Add meal" tone="accent" onPress={() => openAdd(plan.todayWeekday)} />
        <Button
          label="Add week to Grocery List"
          tone="ghost"
          onPress={() => {
            void send(`/api/mobile/weekly-plan/grocery?tz=${encodeURIComponent(zone)}`, { method: "POST" }).then((data) => {
              if (data) setNote(data.grocery?.message || "Added this week's meals to the grocery list.");
            });
          }}
        />
        <Pressable style={styles.groceryLink} onPress={() => router.replace("/cookbook/grocery")}>
          <ShoppingBag size={16} color={colors.ink} />
          <Text style={styles.groceryText}>Open Grocery List</Text>
        </Pressable>
      </View>

      {adding || editingId ? (
        <View style={styles.editor}>
          <View style={styles.headerRow}>
            <Text style={styles.section}>{editingId ? "Edit meal" : "Add meal"}</Text>
            <Pressable
              onPress={() => {
                setAdding(false);
                setEditingId(null);
              }}
            >
              <Text style={styles.muted}>Close</Text>
            </Pressable>
          </View>
          <View style={styles.segment}>
            <Pressable style={[styles.segmentBtn, draft.source === "recipe" && styles.segmentOn]} onPress={() => setDraft({ ...draft, source: "recipe" })}>
              <Text style={[styles.segmentText, draft.source === "recipe" && styles.segmentTextOn]}>Recipe</Text>
            </Pressable>
            <Pressable
              style={[styles.segmentBtn, draft.source === "custom" && styles.segmentOn]}
              onPress={() => setDraft({ ...draft, source: "custom", recipeId: "" })}
            >
              <Text style={[styles.segmentText, draft.source === "custom" && styles.segmentTextOn]}>Custom</Text>
            </Pressable>
          </View>
          {draft.source === "recipe" ? (
            <View style={{ marginTop: 12, gap: 8 }}>
              <View style={styles.searchWrap}>
                <Search size={16} color={colors.muted} />
                <TextInput
                  style={styles.search}
                  placeholder="Search cookbook"
                  placeholderTextColor={colors.muted}
                  value={query}
                  onChangeText={setQuery}
                />
              </View>
              {candidates.length === 0 ? (
                <Text style={styles.meta}>Save a recipe, or write one of your own, then pick it here.</Text>
              ) : (
                candidates.map((candidate) => {
                  const active = draft.recipeId === candidate.id;
                  return (
                    <Pressable
                      key={candidate.id}
                      style={[styles.candidate, active && styles.candidateOn]}
                      onPress={() => setDraft({ ...draft, recipeId: candidate.id })}
                    >
                      {candidate.image ? <Image source={{ uri: mediaUrl(candidate.image) }} style={styles.thumb} contentFit="cover" /> : <View style={styles.thumb} />}
                      <View style={{ flex: 1 }}>
                        <Text style={styles.dinnerTitle}>{candidate.title}</Text>
                        <Text style={styles.meta}>@{candidate.username}</Text>
                      </View>
                    </Pressable>
                  );
                })
              )}
            </View>
          ) : (
            <TextInput
              style={[styles.input, { marginTop: 12 }]}
              placeholder="Meal title"
              placeholderTextColor={colors.muted}
              value={draft.title}
              onChangeText={(title) => setDraft({ ...draft, title })}
            />
          )}
          <TextInput
            style={[styles.input, { marginTop: 10, minHeight: 64 }]}
            placeholder="Note"
            placeholderTextColor={colors.muted}
            value={draft.note}
            onChangeText={(next) => setDraft({ ...draft, note: next })}
            multiline
          />
          <Text style={styles.fieldLabel}>Day</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
            {DAYS.map((day) => (
              <Pressable key={day.id} onPress={() => setDraft({ ...draft, weekday: day.id })} style={[styles.pill, draft.weekday === day.id && styles.pillOn]}>
                <Text style={[styles.pillText, draft.weekday === day.id && styles.pillTextOn]}>{day.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <Text style={styles.fieldLabel}>Meal</Text>
          <View style={styles.wrapPills}>
            {MEAL_TYPES.map((type) => (
              <Pressable key={type.id} onPress={() => setDraft({ ...draft, mealType: type.id })} style={[styles.pill, draft.mealType === type.id && styles.pillOn]}>
                <Text style={[styles.pillText, draft.mealType === type.id && styles.pillTextOn]}>{type.label}</Text>
              </Pressable>
            ))}
          </View>
          {draft.mealType === "custom" ? (
            <TextInput
              style={[styles.input, { marginTop: 10 }]}
              placeholder="Custom meal type"
              placeholderTextColor={colors.muted}
              value={draft.customMealType}
              onChangeText={(customMealType) => setDraft({ ...draft, customMealType })}
            />
          ) : null}
          <View style={{ marginTop: 14 }}>
            <Button label={editingId ? "Save meal" : "Add meal"} tone="accent" onPress={() => void saveDraft()} />
          </View>
        </View>
      ) : null}

      {grouped.map((group) => (
        <View key={group.id} style={styles.dayCard}>
          <View style={styles.headerRow}>
            <Text style={styles.dayTitle}>
              {group.full}
              {group.id === plan.todayWeekday ? " · Today" : ""}
            </Text>
            <Pressable style={styles.addDay} onPress={() => openAdd(group.id)}>
              <Plus size={14} color={colors.accent} />
              <Text style={styles.link}>Add</Text>
            </Pressable>
          </View>
          {group.meals.length === 0 ? (
            <Text style={styles.meta}>No meals</Text>
          ) : (
            group.meals.map((meal) => (
              <View key={meal.id} style={[styles.mealRow, meal.cooked && { opacity: 0.7 }]}>
                <Pressable
                  style={styles.dinnerHead}
                  onPress={() => (meal.recipe ? router.push(`/recipe/${meal.recipe.slug}`) : undefined)}
                >
                  {meal.recipe?.image ? (
                    <Image source={{ uri: mediaUrl(meal.recipe.image) }} style={styles.thumb} contentFit="cover" />
                  ) : (
                    <View style={[styles.thumb, styles.thumbIcon]}>
                      <CalendarDays size={18} color={colors.accent} />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.mealType}>{meal.mealLabel}</Text>
                    <Text style={styles.dinnerTitle}>{meal.title}</Text>
                    {meal.note ? <Text style={styles.meta}>{meal.note}</Text> : null}
                  </View>
                  {meal.cooked ? <Check size={18} color={colors.accent} /> : null}
                </Pressable>
                <View style={styles.actions}>
                  {meal.recipe ? (
                    <Pressable onPress={() => router.push(`/recipe/${meal.recipe!.slug}/cook`)}>
                      <Text style={styles.link}>Cook Mode</Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    onPress={() =>
                      void send(`/api/mobile/weekly-plan/meals/${meal.id}/grocery?tz=${encodeURIComponent(zone)}`, { method: "POST" }).then((data) => {
                        if (data) setNote(data.grocery?.message || "Added to the grocery list.");
                      })
                    }
                  >
                    <Text style={styles.link}>Grocery</Text>
                  </Pressable>
                  <Pressable onPress={() => openEdit(meal)}>
                    <Text style={styles.link}>Edit</Text>
                  </Pressable>
                  {!meal.cooked ? (
                    <Pressable
                      onPress={() => {
                        if (meal.recipe) setPromptId(meal.id);
                        else {
                          void send(`/api/mobile/weekly-plan/cooked?tz=${encodeURIComponent(zone)}`, {
                            method: "POST",
                            body: JSON.stringify({ mealId: meal.id, dinnerId: meal.id, timezone: zone }),
                          });
                        }
                      }}
                    >
                      <Text style={styles.link}>Mark cooked</Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    onPress={() => void send(`/api/mobile/weekly-plan/meals/${meal.id}?tz=${encodeURIComponent(zone)}`, { method: "DELETE" })}
                    style={styles.remove}
                  >
                    <Trash2 size={14} color={colors.muted} />
                    <Text style={styles.muted}>Remove</Text>
                  </Pressable>
                </View>
                {promptId === meal.id && meal.recipe ? (
                  <View style={{ marginTop: 12 }}>
                    <CookedItPrompt
                      recipeId={meal.recipe.id}
                      slug={meal.recipe.slug}
                      title={meal.title}
                      dinnerId={meal.id}
                      onPrivate={() => void load()}
                    />
                  </View>
                ) : null}
              </View>
            ))
          )}
        </View>
      ))}

      <View style={styles.reminders}>
        <Text style={styles.section}>Cook-tonight reminders</Text>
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
    title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink, marginTop: 4 },
    sectionTitle: { fontFamily: fonts.display, fontSize: 32, color: colors.ink },
    headerRow: { marginTop: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
    error: { color: colors.accent, marginTop: 8 },
    meta: { color: colors.muted, marginTop: 4, fontSize: 13 },
    tonight: { marginTop: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 22, padding: 16 },
    tonightTitle: { marginTop: 6, fontFamily: fonts.display, fontSize: 28, color: colors.ink },
    mealType: { color: colors.muted, fontSize: 11, fontWeight: "700", letterSpacing: 1.1, textTransform: "uppercase" },
    section: { fontFamily: fonts.display, fontSize: 28, color: colors.ink },
    actionsTop: { marginTop: 16, gap: 10 },
    groceryLink: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.chip, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
    groceryText: { color: colors.ink, fontWeight: "700" },
    editor: { marginTop: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 22, padding: 14 },
    segment: { marginTop: 12, flexDirection: "row", backgroundColor: colors.chip, borderRadius: 999, padding: 3 },
    segmentBtn: { flex: 1, minHeight: 34, borderRadius: 999, alignItems: "center", justifyContent: "center" },
    segmentOn: { backgroundColor: colors.card },
    segmentText: { color: colors.muted, fontWeight: "600" },
    segmentTextOn: { color: colors.ink },
    searchWrap: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.chip, borderRadius: 14, paddingHorizontal: 12 },
    search: { flex: 1, paddingVertical: 10, color: colors.ink },
    candidate: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 8, backgroundColor: colors.card },
    candidateOn: { borderColor: colors.ink, backgroundColor: colors.chip },
    thumb: { width: 56, height: 56, borderRadius: 12, backgroundColor: colors.chip },
    thumbIcon: { alignItems: "center", justifyContent: "center" },
    dinnerTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.ink },
    input: { backgroundColor: colors.chip, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, color: colors.ink },
    fieldLabel: { marginTop: 12, color: colors.ink, fontWeight: "700" },
    pills: { gap: 8, paddingVertical: 10 },
    wrapPills: { marginTop: 8, flexDirection: "row", flexWrap: "wrap", gap: 8 },
    pill: { backgroundColor: colors.chip, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
    pillOn: { backgroundColor: colors.button },
    pillText: { color: colors.ink, fontWeight: "600", fontSize: 12 },
    pillTextOn: { color: colors.buttonText },
    dayCard: { marginTop: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 18, padding: 12 },
    dayTitle: { fontFamily: fonts.display, fontSize: 24, color: colors.ink },
    addDay: { flexDirection: "row", alignItems: "center", gap: 4 },
    mealRow: { marginTop: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 10, backgroundColor: colors.paper },
    dinnerHead: { flexDirection: "row", alignItems: "center", gap: 10 },
    row: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8, flexWrap: "wrap" },
    actions: { marginTop: 10, flexDirection: "row", flexWrap: "wrap", gap: 14, alignItems: "center" },
    link: { color: colors.accent, fontWeight: "600" },
    muted: { color: colors.muted, fontWeight: "600" },
    remove: { marginLeft: "auto", flexDirection: "row", alignItems: "center", gap: 4 },
    reminders: { marginTop: 22, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 22, padding: 16 },
    switchRow: { marginTop: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    time: { width: 88, backgroundColor: colors.chip, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, color: colors.ink, textAlign: "center" },
  });
}
