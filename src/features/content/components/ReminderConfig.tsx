import React, { useState, useEffect } from 'react';
import { REMINDER_OPTIONS } from '../../../types/content';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendTestNotification,
  isNotificationSupported,
  isCapacitorNative,
  NotificationPermissionState,
} from '../../../lib/notifications';
import { formatDateTime } from '../../../lib/date';
import { Button } from '../../../components/ui/Buttons';
import {
  Bell,
  BellOff,
  AlertTriangle,
  Clock,
  ShieldAlert,
  CheckCircle2,
  Smartphone,
  Globe,
  Send,
} from 'lucide-react';

interface ReminderConfigProps {
  scheduledAt?: string | null;
  reminderEnabled: boolean;
  onReminderEnabledChange: (enabled: boolean) => void;
  reminderMinutesBefore: number;
  onReminderMinutesChange: (minutes: number) => void;
  timezone: string;
  hideHeaderSwitch?: boolean;
}

export const ReminderConfig: React.FC<ReminderConfigProps> = ({
  scheduledAt,
  reminderEnabled,
  onReminderEnabledChange,
  reminderMinutesBefore,
  onReminderMinutesChange,
  timezone,
  hideHeaderSwitch = false,
}) => {
  const [permission, setPermission] = useState<NotificationPermissionState>('default');
  const [isRequesting, setIsRequesting] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const isSupported = isNotificationSupported();
  const isNative = isCapacitorNative();

  useEffect(() => {
    getNotificationPermission().then(setPermission);
  }, []);

  const handleToggle = async (enabled: boolean) => {
    if (enabled && permission === 'default') {
      setIsRequesting(true);
      const res = await requestNotificationPermission();
      setPermission(res);
      setIsRequesting(false);
    }
    onReminderEnabledChange(enabled);
  };

  const handleRequestPermission = async () => {
    setIsRequesting(true);
    const res = await requestNotificationPermission();
    setPermission(res);
    setIsRequesting(false);
  };

  const handleTestNotification = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await sendTestNotification();
      setTestResult(res);
      const updatedPerm = await getNotificationPermission();
      setPermission(updatedPerm);
    } catch (err: any) {
      setTestResult({ success: false, message: err.message || 'Failed to trigger test notification.' });
    } finally {
      setIsTesting(false);
      setTimeout(() => setTestResult(null), 5000);
    }
  };

  let triggerTime: Date | null = null;
  let isPast = false;

  if (scheduledAt) {
    const scheduledMs = new Date(scheduledAt).getTime();
    if (!isNaN(scheduledMs)) {
      const triggerMs = scheduledMs - reminderMinutesBefore * 60 * 1000;
      triggerTime = new Date(triggerMs);
      isPast = triggerMs <= Date.now();
    }
  }

  return (
    <div
      className={
        hideHeaderSwitch
          ? 'flex flex-col gap-3.5'
          : 'bg-[#F6F7F2] dark:bg-[#141E19] rounded-xl p-4 border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-3.5'
      }
    >
      {!hideHeaderSwitch && (
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                reminderEnabled && permission === 'granted' && !isPast
                  ? 'bg-[#E9F1E5] text-[#19422D] dark:bg-[#1D3E2C] dark:text-[#6EE7A8]'
                  : 'bg-[#ECEEE7] text-[#5A665E] dark:bg-[#1E2C24] dark:text-[#98A89E]'
              }`}
            >
              {reminderEnabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-[#142018] dark:text-[#ECF2EE]">
                Publishing Reminder
              </span>
              <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E]">
                Get notified when this content is due to be published
              </span>
            </div>
          </div>

          <label className="relative inline-flex items-center cursor-pointer select-none">
            <input
              type="checkbox"
              checked={reminderEnabled}
              onChange={(e) => handleToggle(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-10 h-5.5 bg-[#D4D9CD] dark:bg-[#2B3B31] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-4.5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-[#19422D] dark:peer-checked:bg-[#2B6E4B]"></div>
          </label>
        </div>
      )}

      {reminderEnabled && (
        <div className={`flex flex-col gap-3 ${!hideHeaderSwitch ? 'pt-3 border-t border-[#E4E6DE] dark:border-[#28362D]' : ''}`}>
          {!isSupported ? (
            <div className="p-3 rounded-lg bg-[#FCF3DE] dark:bg-[#362812] border border-[#F0DCAA] dark:border-[#59421B] text-xs text-[#8F5C00] dark:text-[#FCD34D] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Notifications are not supported in this environment. Your preference will be saved, but reminders cannot be fired.
              </span>
            </div>
          ) : permission === 'denied' ? (
            <div className="p-3 rounded-lg bg-[#FDECEA] dark:bg-[#451618] border border-[#F5C6C3] dark:border-[#6B2326] text-xs text-[#9E1C1C] dark:text-[#FCA5A5] flex flex-col gap-2">
              <div className="flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-relaxed">
                  Notification permission was denied. Reminders cannot be delivered until notifications are allowed in your device or browser settings.
                </span>
              </div>
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="outlined"
                  size="sm"
                  onClick={handleRequestPermission}
                  loading={isRequesting}
                >
                  Retry Permission
                </Button>
              </div>
            </div>
          ) : permission === 'default' ? (
            <div className="p-3 rounded-lg bg-white dark:bg-[#17221C] border border-[#E4E6DE] dark:border-[#28362D] text-xs flex items-center justify-between gap-2">
              <span className="text-[#5A665E] dark:text-[#98A89E]">
                Reminders require permission to notify you.
              </span>
              <Button
                type="button"
                variant="tonal"
                size="sm"
                onClick={handleRequestPermission}
                loading={isRequesting}
              >
                Grant Permission
              </Button>
            </div>
          ) : null}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col">
              <label className="text-xs font-medium text-[#142018] dark:text-[#ECF2EE]">
                Remind Me
              </label>
              <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E]">
                Notification delivery timing
              </span>
            </div>

            <select
              value={reminderMinutesBefore}
              onChange={(e) => onReminderMinutesChange(Number(e.target.value))}
              className="bg-white dark:bg-[#17221C] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg px-3 py-1.5 text-xs text-[#142018] dark:text-[#ECF2EE] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8] cursor-pointer"
            >
              {REMINDER_OPTIONS.map((opt) => (
                <option key={opt.minutes} value={opt.minutes}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {triggerTime && (
            <div className="p-2.5 rounded-lg bg-white dark:bg-[#17221C] border border-[#E4E6DE] dark:border-[#28362D] flex flex-col gap-1 text-xs">
              {isPast ? (
                <div className="flex items-center gap-1.5 text-[#8F5C00] dark:text-[#FCD34D] font-medium">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    The reminder time ({formatDateTime(triggerTime.toISOString(), timezone)}) has already passed.
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-[#5A665E] dark:text-[#98A89E]">
                  <Clock className="w-3.5 h-3.5 text-[#19422D] dark:text-[#6EE7A8] shrink-0" />
                  <span>
                    Reminder will trigger on{' '}
                    <strong className="text-[#142018] dark:text-[#ECF2EE]">
                      {formatDateTime(triggerTime.toISOString(), timezone)}
                    </strong>
                  </span>
                </div>
              )}

              <div className="flex items-center gap-1.5 text-[11px] text-[#5A665E] dark:text-[#98A89E] pt-0.5">
                {isNative ? (
                  <>
                    <Smartphone className="w-3 h-3 text-[#16A34A] dark:text-[#4ADE80] shrink-0" />
                    <span>Android Local Notification (delivers even when app is closed)</span>
                  </>
                ) : (
                  <>
                    <Globe className="w-3 h-3 text-[#19422D] dark:text-[#6EE7A8] shrink-0" />
                    <span>Browser Notification (delivers while web app or tab is open)</span>
                  </>
                )}
              </div>
            </div>
          )}

          {isSupported && (
            <div className="flex flex-col gap-2 pt-1">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E]">
                  Verify notification delivery on this device:
                </span>
                <Button
                  type="button"
                  variant="outlined"
                  size="sm"
                  icon={<Send className="w-3.5 h-3.5" />}
                  onClick={handleTestNotification}
                  loading={isTesting}
                >
                  Test Reminder
                </Button>
              </div>

              {testResult && (
                <div
                  className={`p-2.5 rounded-lg text-xs flex items-center gap-2 ${
                    testResult.success
                      ? 'bg-[#E9F4EA] dark:bg-[#133120] border border-[#C4E0C8] dark:border-[#2C5A41] text-[#1B5E31] dark:text-[#86EFAC]'
                      : 'bg-[#FDECEA] dark:bg-[#451618] border border-[#F5C6C3] dark:border-[#6B2326] text-[#9E1C1C] dark:text-[#FCA5A5]'
                  }`}
                >
                  {testResult.success ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{testResult.message}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
