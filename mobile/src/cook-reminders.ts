import * as Notifications from "expo-notifications";

const PREFIX = "passata.cook-tonight.";

export type ReminderNight = {
  dinnerId: string;
  date: string;
  title: string;
};

export type ReminderPlan = {
  reminders: { enabled: boolean; time: string; timezone: string };
  reminderNights: ReminderNight[];
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

function identifier(dinnerId: string) {
  return `${PREFIX}${dinnerId}`;
}

function fireDate(date: string, time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, (month || 1) - 1, day || 1, hours || 17, minutes || 0, 0, 0);
}

export async function requestLocalReminderPermission() {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const next = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: false, allowSound: true },
  });
  return Boolean(next.granted);
}

export async function clearCookTonightReminders() {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(
    scheduled
      .filter((item) => item.identifier.startsWith(PREFIX))
      .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier).catch(() => undefined)),
  );
}

export async function syncCookTonightReminders(plan: ReminderPlan) {
  await clearCookTonightReminders();
  if (!plan.reminders.enabled) return;
  const allowed = await Notifications.getPermissionsAsync();
  if (!allowed.granted) return;
  const now = Date.now();
  for (const night of plan.reminderNights) {
    const when = fireDate(night.date, plan.reminders.time);
    if (when.getTime() <= now) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: identifier(night.dinnerId),
      content: {
        title: "Cooking tonight",
        body: night.title,
        sound: false,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: when,
      },
    }).catch(() => undefined);
  }
}
