import React, { useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { useTheme } from '../../../context/ThemeContext';
import { useSettings, COMMON_TIMEZONES } from '../../../context/SettingsContext';
import { Button } from '../../../components/ui/Buttons';
import { ConfirmDialog } from '../../../components/ui/Dialog';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendTestNotification,
  isNotificationSupported,
  isCapacitorNative,
  NotificationPermissionState,
} from '../../../lib/notifications';
import {
  User,
  LogOut,
  Moon,
  Sun,
  Globe,
  Smartphone,
  ShieldCheck,
  Check,
  Bell,
  CheckCircle2,
  ChevronDown,
} from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const { user, signOutUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const { timezone, setTimezone } = useSettings();

  const [showSignOutDialog, setShowSignOutDialog] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [showCapacitorGuide, setShowCapacitorGuide] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermissionState>('default');
  const [isRequestingPerm, setIsRequestingPerm] = useState(false);
  const [testNotifMessage, setTestNotifMessage] = useState<string | null>(null);

  React.useEffect(() => {
    getNotificationPermission().then(setNotifPermission);
  }, []);

  const handleRequestPerm = async () => {
    setIsRequestingPerm(true);
    const result = await requestNotificationPermission();
    setNotifPermission(result);
    setIsRequestingPerm(false);
  };

  const handleSendTestNotification = async () => {
    try {
      const res = await sendTestNotification();
      setTestNotifMessage(res.message);
      const perm = await getNotificationPermission();
      setNotifPermission(perm);
      setTimeout(() => setTestNotifMessage(null), 4000);
    } catch (e: any) {
      setTestNotifMessage(e.message || 'Error triggering notification.');
    }
  };

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOutUser();
      setShowSignOutDialog(false);
    } catch (err) {
      console.error('Error signing out:', err);
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto w-full">
      <header className="mb-6">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#4F6354] dark:text-[#8FB49B] mb-1">
          <span className="w-3 h-[1.5px] bg-[#19422D] dark:bg-[#6EE7A8] inline-block" aria-hidden="true" />
          <span>Workspace Preferences</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#142018] dark:text-[#ECF2EE]">
          Settings
        </h1>
        <p className="text-xs sm:text-sm text-[#5A665E] dark:text-[#98A89E] mt-1">
          Manage your account, display theme, notification alerts, and publishing timezone.
        </p>
      </header>

      <div className="flex flex-col gap-5">
        {/* Account Information */}
        <section className="bg-white dark:bg-[#17221C] rounded-xl p-5 sm:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#19422D] dark:text-[#6EE7A8]">
            Account Information
          </h2>

          <div className="flex items-center gap-4">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'User'}
                className="w-13 h-13 rounded-xl border border-[#E4E6DE] dark:border-[#28362D] object-cover"
              />
            ) : (
              <div className="w-13 h-13 rounded-xl bg-[#E9F1E5] dark:bg-[#1D3E2C] text-[#19422D] dark:text-[#6EE7A8] flex items-center justify-center font-bold text-lg">
                <User className="w-6 h-6" />
              </div>
            )}

            <div className="flex flex-col min-w-0">
              <span className="text-base font-semibold text-[#142018] dark:text-[#ECF2EE] truncate">
                {user?.displayName || 'Personal Content Creator'}
              </span>
              <span className="text-xs text-[#5A665E] dark:text-[#98A89E] truncate">
                {user?.email}
              </span>
              <div className="flex items-center gap-1.5 mt-1 text-[11px] text-[#16A34A] dark:text-[#4ADE80] font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Google Verified Account</span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#ECEEE7] dark:border-[#26362C] flex justify-start">
            <Button
              variant="outlined"
              size="sm"
              icon={<LogOut className="w-4 h-4" />}
              onClick={() => setShowSignOutDialog(true)}
            >
              Sign out
            </Button>
          </div>
        </section>

        {/* Appearance & Theme */}
        <section className="bg-white dark:bg-[#17221C] rounded-xl p-5 sm:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-4">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#19422D] dark:text-[#6EE7A8]">
              Appearance & Theme
            </h2>
            <p className="text-xs text-[#5A665E] dark:text-[#98A89E] mt-1">
              Switch between crisp Daylight workspace and deep forest Night Mode.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`flex items-center gap-3 p-3.5 rounded-xl border transition-all cursor-pointer ${
                theme === 'light'
                  ? 'bg-[#E9F1E5] text-[#19422D] border-[#19422D] font-semibold shadow-xs'
                  : 'bg-[#F6F7F2] dark:bg-[#141E19] border-[#E4E6DE] dark:border-[#28362D] text-[#142018] dark:text-[#ECF2EE] hover:bg-[#ECEEE6] dark:hover:bg-[#1E2C24]'
              }`}
            >
              <Sun className="w-5 h-5 shrink-0" />
              <div className="flex flex-col text-left">
                <span className="text-sm">Light Mode</span>
                <span className="text-[11px] opacity-75">Default bright theme</span>
              </div>
              {theme === 'light' && <Check className="w-4 h-4 ml-auto shrink-0" />}
            </button>

            <button
              type="button"
              onClick={() => setTheme('night')}
              className={`flex items-center gap-3 p-3.5 rounded-xl border transition-all cursor-pointer ${
                theme === 'night'
                  ? 'bg-[#1D3E2C] text-[#C7F5DA] border-[#6EE7A8] font-semibold shadow-xs'
                  : 'bg-[#F6F7F2] dark:bg-[#141E19] border-[#E4E6DE] dark:border-[#28362D] text-[#142018] dark:text-[#ECF2EE] hover:bg-[#ECEEE6] dark:hover:bg-[#1E2C24]'
              }`}
            >
              <Moon className="w-5 h-5 shrink-0" />
              <div className="flex flex-col text-left">
                <span className="text-sm">Night Mode</span>
                <span className="text-[11px] opacity-75">Deep forest dark theme</span>
              </div>
              {theme === 'night' && <Check className="w-4 h-4 ml-auto shrink-0" />}
            </button>
          </div>
        </section>

        {/* Timezone Preference */}
        <section className="bg-white dark:bg-[#17221C] rounded-xl p-5 sm:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-4">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#19422D] dark:text-[#6EE7A8]">
              Display Timezone
            </h2>
            <p className="text-xs text-[#5A665E] dark:text-[#98A89E] mt-1">
              Initial default is Asia/Jakarta. Content schedules and calendar hours sync consistently across devices.
            </p>
          </div>

          <div className="flex flex-col gap-2 max-w-md">
            <div className="relative">
              <Globe className="w-4 h-4 text-[#5A665E] dark:text-[#98A89E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full bg-white dark:bg-[#141E19] border border-[#DCE0D5] dark:border-[#2B3B31] rounded-lg pl-10 pr-9 py-2.5 text-sm text-[#142018] dark:text-[#ECF2EE] focus:outline-none focus:border-[#19422D] dark:focus:border-[#6EE7A8] cursor-pointer appearance-none"
              >
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz} {tz === 'Asia/Jakarta' ? '(Default)' : ''}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#5A665E] dark:text-[#98A89E] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
            <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E] px-1">
              Currently active timezone: <strong className="text-[#142018] dark:text-[#ECF2EE]">{timezone}</strong>
            </span>
          </div>
        </section>

        {/* Notification Settings */}
        <section className="bg-white dark:bg-[#17221C] rounded-xl p-5 sm:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#19422D] dark:text-[#6EE7A8]">
                Notification Reminders
              </h2>
              <p className="text-xs text-[#5A665E] dark:text-[#98A89E] mt-1">
                Manage publishing reminders and check platform notification support.
              </p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-[#E9F1E5] dark:bg-[#1D3E2C] text-[#19422D] dark:text-[#6EE7A8] flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-[#F6F7F2] dark:bg-[#141E19] border border-[#E4E6DE] dark:border-[#28362D]">
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-[#142018] dark:text-[#ECF2EE]">
                  Permission Status
                </span>
                <span className="text-[11px] text-[#5A665E] dark:text-[#98A89E]">
                  {isCapacitorNative() ? 'Android Local Notifications' : 'Browser Web Notifications'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`text-xs px-2.5 py-1 rounded-full font-medium border ${
                    notifPermission === 'granted'
                      ? 'bg-[#E9F4EA] text-[#1B5E31] border-[#C4E0C8] dark:bg-[#133120] dark:text-[#86EFAC] dark:border-[#2C5A41]'
                      : notifPermission === 'denied'
                      ? 'bg-[#FDECEA] text-[#9E1C1C] border-[#F5C6C3] dark:bg-[#451618] dark:text-[#FCA5A5] dark:border-[#6B2326]'
                      : 'bg-white dark:bg-[#17221C] text-[#5A665E] dark:text-[#98A89E] border-[#DCE0D5] dark:border-[#2B3B31]'
                  }`}
                >
                  {notifPermission === 'granted'
                    ? 'Granted'
                    : notifPermission === 'denied'
                    ? 'Denied'
                    : notifPermission === 'unsupported'
                    ? 'Unsupported'
                    : 'Not Requested'}
                </span>

                {notifPermission !== 'granted' && isNotificationSupported() && (
                  <Button
                    variant="tonal"
                    size="sm"
                    onClick={handleRequestPerm}
                    loading={isRequestingPerm}
                  >
                    {notifPermission === 'denied' ? 'Retry' : 'Enable'}
                  </Button>
                )}

                {notifPermission === 'granted' && (
                  <Button
                    variant="outlined"
                    size="sm"
                    onClick={handleSendTestNotification}
                  >
                    Test
                  </Button>
                )}
              </div>
            </div>

            {testNotifMessage && (
              <div className="p-2.5 rounded-lg bg-[#E9F4EA] dark:bg-[#133120] border border-[#C4E0C8] dark:border-[#2C5A41] text-xs text-[#1B5E31] dark:text-[#86EFAC] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{testNotifMessage}</span>
              </div>
            )}

            <div className="p-3.5 rounded-lg bg-[#F6F7F2] dark:bg-[#141E19] border border-[#E4E6DE] dark:border-[#28362D] text-xs text-[#5A665E] dark:text-[#98A89E] flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-[#142018] dark:text-[#ECF2EE]">
                {isCapacitorNative() ? (
                  <>
                    <Smartphone className="w-3.5 h-3.5 text-[#16A34A] dark:text-[#4ADE80]" />
                    <span>Android Environment (Capacitor)</span>
                  </>
                ) : (
                  <>
                    <Globe className="w-3.5 h-3.5 text-[#19422D] dark:text-[#6EE7A8]" />
                    <span>Web Browser Environment</span>
                  </>
                )}
              </div>

              {isCapacitorNative() ? (
                <p className="leading-relaxed text-[11px]">
                  Local notifications are scheduled directly on your Android system alarm manager. They will be delivered even if the application is closed or running in the background.
                </p>
              ) : (
                <p className="leading-relaxed text-[11px]">
                  Web browser notifications are delivered while this application is open or active in a browser tab. Standard browsers cannot trigger JavaScript timers when the browser is completely closed without external Web Push infrastructure.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Capacitor Android Packaging Guide */}
        <section className="bg-white dark:bg-[#17221C] rounded-xl p-5 sm:p-6 border border-[#E4E6DE] dark:border-[#28362D] shadow-xs flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#E9F1E5] dark:bg-[#1D3E2C] text-[#19422D] dark:text-[#6EE7A8] flex items-center justify-center shrink-0">
                <Smartphone className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#142018] dark:text-[#ECF2EE]">
                  Android & Capacitor Packaging
                </h2>
                <span className="text-xs text-[#5A665E] dark:text-[#98A89E]">
                  Architecture is pre-configured for Capacitor Android setup
                </span>
              </div>
            </div>

            <Button
              variant="text"
              size="sm"
              onClick={() => setShowCapacitorGuide(!showCapacitorGuide)}
            >
              {showCapacitorGuide ? 'Hide instructions' : 'View instructions'}
            </Button>
          </div>

          {showCapacitorGuide && (
            <div className="mt-2 p-4 rounded-lg bg-[#F6F7F2] dark:bg-[#141E19] border border-[#E4E6DE] dark:border-[#28362D] text-xs text-[#142018] dark:text-[#ECF2EE] flex flex-col gap-3 leading-relaxed">
              <p className="text-[#5A665E] dark:text-[#98A89E]">
                To build a native Android APK / Google Play bundle using this codebase, run these commands in your local development environment:
              </p>
              <div className="bg-white dark:bg-[#0F1713] p-3 rounded-lg border border-[#E4E6DE] dark:border-[#28362D] overflow-x-auto text-[#19422D] dark:text-[#6EE7A8] font-mono">
                1. npm install @capacitor/core @capacitor/cli @capacitor/android<br />
                2. npx cap init "Personal Content Scheduler" "com.frissay.contentscheduler" --web-dir dist<br />
                3. npm run build<br />
                4. npx cap add android<br />
                5. npx cap copy<br />
                6. npx cap open android
              </div>
              <p className="text-[#5A665E] dark:text-[#98A89E] text-[11px]">
                Safe areas, mobile touch sizing, and responsive WebView layouts are already implemented.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Sign Out Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showSignOutDialog}
        onClose={() => setShowSignOutDialog(false)}
        title="Sign Out"
        description="Are you sure you want to sign out of Personal Content Scheduler?"
        confirmLabel="Sign out"
        onConfirm={handleSignOut}
        loading={isSigningOut}
      />
    </div>
  );
};
