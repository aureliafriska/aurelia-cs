import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { getUserProfile, saveUserProfile } from '../lib/firestore';
import { DEFAULT_TIMEZONE, DEFAULT_THEME } from '../types/user';

const REDIRECT_ATTEMPT_KEY = 'pcs_auth_redirect_pending';

function checkIsInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isInIframe: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithRedirectFallback: () => Promise<void>;
  signOutUser: () => Promise<void>;
  authError: string | null;
  authErrorCode: string | null;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authErrorCode, setAuthErrorCode] = useState<string | null>(null);
  const isInIframe = checkIsInIframe();

  useEffect(() => {
    let active = true;
    let authInitialized = false;
    let redirectSettled = false;

    const finishLoadingIfReady = () => {
      if (active && authInitialized && redirectSettled) {
        setLoading(false);
      }
    };

    const hadPendingRedirect = (() => {
      try {
        return sessionStorage.getItem(REDIRECT_ATTEMPT_KEY) === '1';
      } catch {
        return false;
      }
    })();

    // Process any pending redirect result (used as fallback when Firefox blocks popups)
    getRedirectResult(auth)
      .then((result) => {
        if (!active) return;
        if (hadPendingRedirect) {
          try {
            sessionStorage.removeItem(REDIRECT_ATTEMPT_KEY);
          } catch {}
          if (!result?.user && !auth.currentUser) {
            setAuthErrorCode('auth/redirect-blocked');
            setAuthError(
              'Firefox blocked the sign-in session from completing. Try clicking the shield icon in the Firefox address bar to turn off Enhanced Tracking Protection for this site, or disable Container add-ons temporarily.'
            );
          }
        }
      })
      .catch((err: any) => {
        if (!active) return;
        try {
          sessionStorage.removeItem(REDIRECT_ATTEMPT_KEY);
        } catch {}
        if (err?.code && err.code !== 'auth/popup-closed-by-user') {
          setAuthErrorCode(err.code);
          setAuthError(err.message || 'Failed to complete Google sign-in.');
        }
      })
      .finally(() => {
        redirectSettled = true;
        finishLoadingIfReady();
      });

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!active) return;
      setUser(currentUser);
      if (currentUser) {
        try {
          sessionStorage.removeItem(REDIRECT_ATTEMPT_KEY);
        } catch {}
        setAuthError(null);
        setAuthErrorCode(null);
        // Fetch or create profile
        try {
          const profile = await getUserProfile(currentUser.uid);
          if (!profile) {
            await saveUserProfile(currentUser.uid, {
              userId: currentUser.uid,
              email: currentUser.email,
              displayName: currentUser.displayName,
              photoURL: currentUser.photoURL,
              timezone: DEFAULT_TIMEZONE,
              theme: DEFAULT_THEME,
            });
          }
        } catch (err) {
          console.error('Error syncing profile:', err);
        }
      }
      authInitialized = true;
      finishLoadingIfReady();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signInWithRedirectFallback = async () => {
    setAuthError(null);
    setAuthErrorCode(null);
    try {
      try {
        sessionStorage.setItem(REDIRECT_ATTEMPT_KEY, '1');
      } catch {}
      await signInWithRedirect(auth, googleProvider);
    } catch (err: any) {
      try {
        sessionStorage.removeItem(REDIRECT_ATTEMPT_KEY);
      } catch {}
      setAuthErrorCode(err?.code || null);
      setAuthError(err?.message || 'Failed to start redirect sign-in.');
      throw err;
    }
  };

  const signInWithGoogle = async () => {
    setAuthError(null);
    setAuthErrorCode(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      if (err?.code === 'auth/popup-closed-by-user') {
        throw err;
      }

      if (err?.code === 'auth/popup-blocked') {
        if (!isInIframe) {
          // In a top-level Firefox tab, automatically fall back to full-page redirect
          await signInWithRedirectFallback();
          return;
        }
        setAuthErrorCode('auth/popup-blocked');
        setAuthError(
          'The sign-in popup was blocked by your browser (in Firefox this can still happen due to Enhanced Tracking Protection, Container add-ons, or embedded iframe restrictions). Open the app in a new tab to sign in.'
        );
        throw err;
      }

      setAuthErrorCode(err?.code || null);
      setAuthError(err?.message || 'Failed to sign in with Google');
      throw err;
    }
  };

  const signOutUser = async () => {
    setAuthError(null);
    setAuthErrorCode(null);
    try {
      await signOut(auth);
    } catch (err: any) {
      setAuthErrorCode(err?.code || null);
      setAuthError(err?.message || 'Failed to sign out');
      throw err;
    }
  };

  const clearAuthError = () => {
    setAuthError(null);
    setAuthErrorCode(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isInIframe,
        signInWithGoogle,
        signInWithRedirectFallback,
        signOutUser,
        authError,
        authErrorCode,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
