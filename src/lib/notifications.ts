import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { ContentItem } from '../types/content';

export type NotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export interface ScheduleResult {
  success: boolean;
  message?: string;
  triggerTime?: Date;
  isPast?: boolean;
}

// Generate stable 31-bit positive integer ID for Capacitor local notifications
export function getStableNotificationId(contentId: string): number {
  let hash = 0;
  for (let i = 0; i < contentId.length; i++) {
    const char = contentId.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & 0x7fffffff;
  }
  return hash === 0 ? 1 : hash;
}

export function isCapacitorNative(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isNotificationSupported(): boolean {
  if (isCapacitorNative()) {
    return true;
  }
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    typeof Notification !== 'undefined'
  );
}

export async function getNotificationPermission(): Promise<NotificationPermissionState> {
  if (!isNotificationSupported()) {
    return 'unsupported';
  }

  if (isCapacitorNative()) {
    try {
      const status = await LocalNotifications.checkPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'default';
    } catch (e) {
      console.warn('Error checking Capacitor notification permissions:', e);
      return 'unsupported';
    }
  }

  // Web Browser
  try {
    if (typeof Notification === 'undefined') return 'unsupported';
    return Notification.permission as NotificationPermissionState;
  } catch {
    return 'unsupported';
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (!isNotificationSupported()) {
    return 'unsupported';
  }

  if (isCapacitorNative()) {
    try {
      const result = await LocalNotifications.requestPermissions();
      return result.display === 'granted' ? 'granted' : 'denied';
    } catch (e) {
      console.warn('Error requesting Capacitor notification permissions:', e);
      return 'denied';
    }
  }

  // Web Browser
  try {
    if (typeof Notification === 'undefined') return 'unsupported';
    const perm = await Notification.requestPermission();
    return perm as NotificationPermissionState;
  } catch (e) {
    console.warn('Error requesting Web notification permission:', e);
    return 'denied';
  }
}

/**
 * Send an immediate test notification to verify device / browser delivery
 */
export async function sendTestNotification(): Promise<{ success: boolean; message: string }> {
  if (isCapacitorNative()) {
    try {
      const perm = await getNotificationPermission();
      if (perm !== 'granted') {
        const requested = await requestNotificationPermission();
        if (requested !== 'granted') {
          return { success: false, message: 'Notification permission not granted.' };
        }
      }
      await LocalNotifications.schedule({
        notifications: [
          {
            id: 999999,
            title: 'Content publishing reminder (Test)',
            body: 'Test reminder: Your device notifications are working properly!',
            schedule: { at: new Date(Date.now() + 1000) },
          },
        ],
      });
      return { success: true, message: 'Test notification triggered for your device.' };
    } catch (e: any) {
      return { success: false, message: e.message || 'Failed to trigger test notification.' };
    }
  }

  if (!isNotificationSupported()) {
    return { success: false, message: 'Notifications are not supported in this browser.' };
  }

  const perm = await getNotificationPermission();
  if (perm !== 'granted') {
    const requested = await requestNotificationPermission();
    if (requested !== 'granted') {
      return { success: false, message: 'Browser notification permission was not granted.' };
    }
  }

  try {
    new Notification('Content publishing reminder (Test)', {
      body: 'Test reminder: Your browser notifications are working properly!',
      icon: '/favicon.ico',
    });
    return { success: true, message: 'Test notification triggered in your browser.' };
  } catch (e: any) {
    return { success: false, message: e.message || 'Failed to trigger notification.' };
  }
}

// Web Browser Active Timer Management
const WEB_REMINDERS_KEY = 'pcs_web_reminders';
const FIRED_REMINDERS_KEY = 'pcs_fired_reminders';

interface StoredWebReminder {
  contentId: string;
  title: string;
  triggerTimeMs: number;
  minutesBefore: number;
}

function getStoredWebReminders(): StoredWebReminder[] {
  try {
    const raw = localStorage.getItem(WEB_REMINDERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveStoredWebReminders(reminders: StoredWebReminder[]) {
  try {
    localStorage.setItem(WEB_REMINDERS_KEY, JSON.stringify(reminders));
  } catch {}
}

function getFiredReminderKeys(): Set<string> {
  try {
    const raw = localStorage.getItem(FIRED_REMINDERS_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

function markReminderFired(key: string) {
  try {
    const fired = getFiredReminderKeys();
    fired.add(key);
    // Keep set bounded to last 100
    const arr = Array.from(fired).slice(-100);
    localStorage.setItem(FIRED_REMINDERS_KEY, JSON.stringify(arr));
  } catch {}
}

/**
 * Schedule reminder for a scheduled content item
 */
export async function scheduleContentReminder(content: ContentItem): Promise<ScheduleResult> {
  // Reminders are ONLY for Scheduled content with a valid scheduled timestamp and reminder enabled
  if (content.status !== 'scheduled' || !content.reminderEnabled || !content.scheduledAt) {
    await cancelContentReminder(content.id);
    return { success: false, message: 'Reminders are only applicable for Scheduled content.' };
  }

  const scheduledMs = new Date(content.scheduledAt).getTime();
  if (isNaN(scheduledMs)) {
    return { success: false, message: 'Invalid scheduled date and time.' };
  }

  const minutesBefore = content.reminderMinutesBefore ?? 15;
  const triggerMs = scheduledMs - minutesBefore * 60 * 1000;
  const nowMs = Date.now();

  // If reminder time has already passed
  if (triggerMs <= nowMs) {
    await cancelContentReminder(content.id);
    return {
      success: false,
      isPast: true,
      triggerTime: new Date(triggerMs),
      message: 'The reminder time for this schedule has already passed.',
    };
  }

  const triggerDate = new Date(triggerMs);
  const notificationId = getStableNotificationId(content.id);

  // Body copy
  const bodyText =
    minutesBefore === 0
      ? `"${content.title}" is scheduled to be published now.`
      : `"${content.title}" is due to be published in ${
          minutesBefore >= 60 ? `${minutesBefore / 60} hour(s)` : `${minutesBefore} minutes`
        }.`;

  // 1. Android / Capacitor Local Notification
  if (isCapacitorNative()) {
    const perm = await getNotificationPermission();
    if (perm !== 'granted') {
      return { success: false, message: 'Notification permission has not been granted.' };
    }

    try {
      // Cancel previous notification if any to prevent duplicates
      await LocalNotifications.cancel({ notifications: [{ id: notificationId }] });

      await LocalNotifications.schedule({
        notifications: [
          {
            id: notificationId,
            title: 'Content publishing reminder',
            body: bodyText,
            schedule: { at: triggerDate },
            sound: undefined,
            extra: {
              contentId: content.id,
              url: `/content/${content.id}`,
            },
          },
        ],
      });

      return {
        success: true,
        triggerTime: triggerDate,
        message: `Android local notification scheduled for ${triggerDate.toLocaleTimeString()}.`,
      };
    } catch (e: any) {
      console.error('Failed to schedule Capacitor notification:', e);
      return { success: false, message: e.message || 'Failed to schedule local notification.' };
    }
  }

  // 2. Web Browser Notification
  if (!isNotificationSupported()) {
    return { success: false, message: 'Notifications are not supported in this browser.' };
  }

  const perm = await getNotificationPermission();
  if (perm !== 'granted') {
    return { success: false, message: 'Browser notification permission has not been granted.' };
  }

  // Update in stored web reminders queue
  const reminders = getStoredWebReminders().filter((r) => r.contentId !== content.id);
  reminders.push({
    contentId: content.id,
    title: content.title,
    triggerTimeMs: triggerMs,
    minutesBefore,
  });
  saveStoredWebReminders(reminders);

  return {
    success: true,
    triggerTime: triggerDate,
    message: `Browser reminder scheduled for ${triggerDate.toLocaleTimeString()} (active tab).`,
  };
}

/**
 * Cancel pending reminder for a content item
 */
export async function cancelContentReminder(contentId: string): Promise<void> {
  const notificationId = getStableNotificationId(contentId);

  // 1. Cancel in Capacitor Native
  if (isCapacitorNative()) {
    try {
      await LocalNotifications.cancel({ notifications: [{ id: notificationId }] });
    } catch (e) {
      console.warn('Error cancelling Capacitor notification:', e);
    }
  }

  // 2. Cancel in Web storage queue
  const reminders = getStoredWebReminders().filter((r) => r.contentId !== contentId);
  saveStoredWebReminders(reminders);
}

/**
 * Reconcile notifications across content items on app startup
 */
export async function reconcileReminders(items: ContentItem[]): Promise<void> {
  for (const item of items) {
    if (item.status === 'scheduled' && item.reminderEnabled && item.scheduledAt) {
      const scheduledMs = new Date(item.scheduledAt).getTime();
      const minutesBefore = item.reminderMinutesBefore ?? 15;
      const triggerMs = scheduledMs - minutesBefore * 60 * 1000;
      if (triggerMs > Date.now()) {
        await scheduleContentReminder(item);
      } else {
        await cancelContentReminder(item.id);
      }
    } else {
      await cancelContentReminder(item.id);
    }
  }
}

/**
 * Web Active Reminder Poller:
 * Checks stored web reminders periodically while the browser tab is open
 */
let isPollerStarted = false;

export function startWebReminderPoller(onNotificationClick?: (contentId: string) => void) {
  if (
    isPollerStarted ||
    typeof window === 'undefined' ||
    isCapacitorNative() ||
    !isNotificationSupported()
  ) {
    return;
  }
  isPollerStarted = true;

  const checkReminders = () => {
    try {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    } catch {
      return;
    }
    const now = Date.now();
    const reminders = getStoredWebReminders();
    const remaining: StoredWebReminder[] = [];

    for (const rem of reminders) {
      // Trigger if within 30 seconds of due time or due now
      if (now >= rem.triggerTimeMs) {
        const fireKey = `${rem.contentId}-${rem.triggerTimeMs}`;
        const firedKeys = getFiredReminderKeys();

        if (!firedKeys.has(fireKey)) {
          markReminderFired(fireKey);

          try {
            const body =
              rem.minutesBefore === 0
                ? `"${rem.title}" is scheduled to be published now.`
                : `"${rem.title}" is due to be published in ${rem.minutesBefore} minutes.`;

            const notif = new Notification('Content publishing reminder', {
              body,
              icon: '/favicon.ico',
            });

            notif.onclick = () => {
              window.focus();
              if (onNotificationClick) {
                onNotificationClick(rem.contentId);
              } else {
                window.location.hash = `#/content/${rem.contentId}`;
              }
            };
          } catch (e) {
            console.error('Error firing web notification:', e);
          }
        }
      } else {
        remaining.push(rem);
      }
    }

    if (remaining.length !== reminders.length) {
      saveStoredWebReminders(remaining);
    }
  };

  // Check immediately, then poll every 10 seconds while the web app is open
  checkReminders();
  setInterval(checkReminders, 10000);
}
