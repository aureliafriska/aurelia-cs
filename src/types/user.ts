export interface UserProfile {
  userId: string;
  email?: string | null;
  displayName?: string | null;
  photoURL?: string | null;
  timezone: string;
  theme: 'night' | 'light';
  updatedAt?: string;
}

export const DEFAULT_TIMEZONE = 'Asia/Jakarta';
export const DEFAULT_THEME = 'night';
