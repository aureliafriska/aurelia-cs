import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { getUserProfile, saveUserProfile } from '../lib/firestore';
import { DEFAULT_TIMEZONE } from '../types/user';

interface SettingsContextType {
  timezone: string;
  setTimezone: (tz: string) => Promise<void>;
  availableTimezones: string[];
}

const TIMEZONE_STORAGE_KEY = 'pcs_timezone';

export const COMMON_TIMEZONES = [
  'Asia/Jakarta',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Asia/Bangkok',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Australia/Sydney',
];

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [timezone, setTimezoneState] = useState<string>(() => {
    return localStorage.getItem(TIMEZONE_STORAGE_KEY) || DEFAULT_TIMEZONE;
  });

  useEffect(() => {
    if (user) {
      getUserProfile(user.uid).then((profile) => {
        if (profile?.timezone) {
          setTimezoneState(profile.timezone);
          localStorage.setItem(TIMEZONE_STORAGE_KEY, profile.timezone);
        }
      }).catch(console.error);
    }
  }, [user]);

  const setTimezone = async (newTz: string) => {
    setTimezoneState(newTz);
    localStorage.setItem(TIMEZONE_STORAGE_KEY, newTz);
    if (user) {
      try {
        await saveUserProfile(user.uid, { timezone: newTz });
      } catch (err) {
        console.error('Failed to persist timezone:', err);
      }
    }
  };

  return (
    <SettingsContext.Provider
      value={{
        timezone,
        setTimezone,
        availableTimezones: COMMON_TIMEZONES,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
}
