import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutGrid,
  Calendar as CalendarIcon,
  Folder,
  Settings,
  Layers,
  LogIn,
  Sun,
  Moon,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { Button } from '../ui/Buttons';
import { subscribeUserContent } from '../../lib/firestore';
import { startWebReminderPoller, reconcileReminders } from '../../lib/notifications';

function getUserInitials(displayName?: string | null, email?: string | null): string {
  const source = (displayName || email || 'U').trim();
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export const AppLayout: React.FC = () => {
  const {
    user,
    loading,
    isInIframe,
    signInWithGoogle,
    signInWithRedirectFallback,
    authError,
    authErrorCode,
  } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    if (!user) return;

    // Start background poller for web browser active sessions
    startWebReminderPoller((contentId) => {
      navigate(`/content/${contentId}`);
    });

    // Automatically sync and schedule all upcoming reminders from Firestore
    const unsubscribe = subscribeUserContent(
      user.uid,
      (items) => {
        reconcileReminders(items).catch((e) => console.warn('Error reconciling reminders:', e));
      },
      (err) => {
        console.warn('Firestore subscription error for reminders:', err);
      }
    );

    return () => unsubscribe();
  }, [user, navigate]);

  const isFormOrDetail =
    location.pathname.startsWith('/content/new') ||
    (location.pathname.startsWith('/content/') && location.pathname.split('/').length > 2) ||
    location.pathname.startsWith('/files/new') ||
    (location.pathname.startsWith('/files/') && location.pathname.split('/').length > 2);

  const navItems = [
    {
      to: '/content',
      label: 'Content',
      icon: <LayoutGrid className="w-4 h-4" />,
    },
    {
      to: '/calendar',
      label: 'Calendar',
      icon: <CalendarIcon className="w-4 h-4" />,
    },
    {
      to: '/files',
      label: 'Files',
      icon: <Folder className="w-4 h-4" />,
    },
    {
      to: '/settings',
      label: 'Settings',
      icon: <Settings className="w-4 h-4" />,
    },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F6F6F0] dark:bg-[#0F1713] flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 border-2 border-[#19422D] dark:border-[#6EE7A8] border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-[#5A665E] dark:text-[#98A89E] font-medium">
          Loading Content Scheduler...
        </span>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F6F6F0] dark:bg-[#0F1713] text-[#142018] dark:text-[#ECF2EE] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white dark:bg-[#17221C] rounded-2xl p-8 border border-[#E4E6DE] dark:border-[#28362D] shadow-sm text-center flex flex-col items-center">
          <div className="w-14 h-14 rounded-xl bg-[#BEE8A4] text-[#19422D] flex items-center justify-center mb-5 shadow-xs">
            <Layers className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-[#142018] dark:text-[#ECF2EE] tracking-tight">
            Personal Content Scheduler
          </h1>
          <p className="text-sm text-[#5A665E] dark:text-[#98A89E] mt-2 mb-7 leading-relaxed">
            Organize content ideas, track publishing tasks, and manage weekly publication schedules across TikTok, YouTube, and Discord.
          </p>

          {authError && (
            <div className="w-full p-3.5 mb-4 rounded-xl bg-[#FDECEA] dark:bg-[#451618] border border-[#F5C6C3] dark:border-[#6B2326] text-[#9E1C1C] dark:text-[#FCA5A5] text-xs text-left flex flex-col gap-2.5">
              <p className="leading-relaxed">{authError}</p>

              {(authErrorCode === 'auth/popup-blocked' || authErrorCode === 'auth/redirect-blocked') && (
                isInIframe ? (
                  <a
                    href={window.location.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#19422D] dark:bg-[#2B6E4B] text-white font-semibold hover:opacity-90 transition-opacity text-center"
                  >
                    <span>Open App in New Tab to Sign In</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={() => {
                      setSigningIn(true);
                      signInWithRedirectFallback()
                        .catch(() => setSigningIn(false));
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#17221C] border border-[#F5C6C3] dark:border-[#6B2326] text-[#9E1C1C] dark:text-[#FCA5A5] font-semibold hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    <span>Try Full-Page Redirect Sign-In</span>
                  </button>
                )
              )}
            </div>
          )}

          <Button
            variant="filled"
            size="lg"
            className="w-full"
            loading={signingIn}
            icon={<LogIn className="w-4 h-4" />}
            onClick={() => {
              setSigningIn(true);
              signInWithGoogle()
                .catch(() => {})
                .finally(() => setSigningIn(false));
            }}
          >
            Sign in with Google
          </Button>

          <p className="text-xs text-[#5A665E] dark:text-[#98A89E] mt-5">
            Single-user private workspace with real-time Cloud Firestore synchronization.
          </p>
        </div>
      </div>
    );
  }

  const initials = getUserInitials(user.displayName, user.email);

  return (
    <div className="min-h-screen bg-[#F6F6F0] dark:bg-[#0F1713] text-[#142018] dark:text-[#ECF2EE] flex flex-col antialiased">
      {/* Top Navigation Bar (Dayline Forest Green Header) */}
      <header className="sticky top-0 z-40 w-full bg-[#19422D] dark:bg-[#0B1C13] text-white border-b border-black/10 dark:border-[#1E3327] safe-top">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-15 flex items-center justify-between gap-6">
          {/* Left: Brand + Primary Nav Links */}
          <div className="flex items-center gap-6 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/content')}
              className="flex items-center gap-2.5 shrink-0 cursor-pointer group"
            >
              <div className="w-8 h-8 rounded-lg bg-[#BEE8A4] text-[#19422D] flex items-center justify-center shadow-xs transition-transform group-hover:scale-105">
                <Layers className="w-4.5 h-4.5 stroke-[2.2]" />
              </div>
              <span className="font-bold text-lg tracking-tight text-white whitespace-nowrap">
                Scheduler.
              </span>
            </button>

            <nav className="hidden md:flex items-center gap-1" aria-label="Primary Navigation">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'bg-white/15 text-white'
                        : 'text-white/75 hover:text-white hover:bg-white/10'
                    }`
                  }
                >
                  {item.icon}
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>
          </div>

          {/* Right: Theme Toggle & User Avatar */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title={theme === 'night' ? 'Switch to Light Mode' : 'Switch to Night Mode'}
              aria-label="Toggle theme"
            >
              {theme === 'night' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => navigate('/settings')}
              className="flex items-center gap-2 rounded-full pl-0.5 pr-1 py-0.5 hover:bg-white/10 transition-colors cursor-pointer"
              title={user.email || 'Account Settings'}
              aria-label="Account Settings"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'User'}
                  className="w-8 h-8 rounded-full object-cover border border-white/25"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#CBE4BF] text-[#19422D] font-bold text-xs flex items-center justify-center">
                  {initials}
                </div>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 pb-24 md:pb-10">
        <Outlet />
      </main>

      {/* Mobile Bottom Navigation Bar */}
      {!isFormOrDetail && (
        <nav
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#141E19]/95 backdrop-blur-md border-t border-[#E4E6DE] dark:border-[#26362C] safe-bottom flex items-center justify-around px-2 py-1.5 select-none shadow-lg"
          aria-label="Mobile Navigation"
        >
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-1 px-3.5 rounded-xl transition-colors min-w-[64px] ${
                  isActive
                    ? 'text-[#19422D] dark:text-[#6EE7A8]'
                    : 'text-[#5A665E] dark:text-[#98A89E] hover:text-[#142018] dark:hover:text-[#ECF2EE]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div
                    className={`px-3.5 py-1 rounded-lg transition-colors flex items-center justify-center ${
                      isActive
                        ? 'bg-[#E9F1E5] text-[#19422D] dark:bg-[#1D3E2C] dark:text-[#6EE7A8]'
                        : ''
                    }`}
                  >
                    {item.icon}
                  </div>
                  <span
                    className={`text-[11px] mt-0.5 font-medium ${
                      isActive ? 'font-semibold' : ''
                    }`}
                  >
                    {item.label}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  );
};
