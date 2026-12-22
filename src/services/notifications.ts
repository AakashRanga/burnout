import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { playPhaseChime, triggerSuccessHaptic } from "./audio";

// Configure foreground notifications cleanly on native
if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function ensureNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "granted") return true;
      if (Notification.permission !== "denied") {
        const res = await Notification.requestPermission();
        return res === "granted";
      }
    }
    return false;
  }

  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("calmicu-breaks", {
        name: "CalmICU Break Reminders",
        importance: Notifications.AndroidImportance.DEFAULT,
        sound: "default",
      });
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.status === "granted") return true;
    const req = await Notifications.requestPermissionsAsync();
    return req.status === "granted";
  } catch {
    return false;
  }
}

/**
 * Schedule daily local notifications for the 3 configured workday break windows.
 */
export async function scheduleDailyBreakWindows(windows: string[]): Promise<number> {
  if (Platform.OS === "web") {
    return windows.filter((w) => /^\d{1,2}:\d{2}$/.test(w.trim())).length;
  }

  const granted = await ensureNotificationPermissions();
  if (!granted) return 0;

  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    let count = 0;

    for (const raw of windows) {
      const match = /^(\d{1,2}):(\d{2})$/.exec(raw.trim());
      if (!match) continue;
      const hour = Math.min(23, Math.max(0, Number(match[1])));
      const minute = Math.min(59, Math.max(0, Number(match[2])));

      await Notifications.scheduleNotificationAsync({
        content: {
          title: "CalmICU · Mindful Micro-Break",
          body: "If you are safely away from patient care, take 2 minutes to breathe and reset.",
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
        },
      });
      count += 1;
    }
    return count;
  } catch {
    return 0;
  }
}

/**
 * Schedule a countdown break reminder notification (and trigger chime/alert).
 */
export async function scheduleCountdownNotification(
  seconds: number,
  label: string,
): Promise<string | null> {
  if (Platform.OS === "web") return null;
  const granted = await ensureNotificationPermissions();
  if (!granted) return null;

  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: "CalmICU Break Timer Ready",
        body: `${label} — If safely away from patient care, enjoy a 2–5 minute reset.`,
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(1, seconds),
      },
    });
  } catch {
    return null;
  }
}

export async function cancelScheduledNotification(identifier: string | null): Promise<void> {
  if (!identifier || Platform.OS === "web") return;
  try {
    await Notifications.cancelScheduledNotificationAsync(identifier);
  } catch {
    // Ignore
  }
}

export function fireInAppReminderAlert(title: string, body: string): void {
  void playPhaseChime(2);
  triggerSuccessHaptic();
  if (Platform.OS === "web" && typeof window !== "undefined" && "Notification" in window) {
    if (Notification.permission === "granted") {
      try {
        new Notification(title, { body });
      } catch {
        // Ignore
      }
    }
  }
}
