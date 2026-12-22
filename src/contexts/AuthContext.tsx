import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { auth, googleProvider } from '../lib/firebase.ts';
import {
  consumeOneAiQuota,
  createInitialUserProfile,
  getUserProfile,
  updateUserProfileFields,
} from '../lib/firestoreService.ts';
import { hasUnlimitedQuota, isSuperAdmin } from '../lib/permissions.ts';
import type { Locale, UserProfile } from '../types/documind.ts';

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  isUnlimited: boolean;
  locale: Locale;
  setLocale: (loc: Locale) => void;
  refreshProfile: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (fullName: string, email: string, password: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  saveProfileFields: (fields: {
    displayName?: string;
    preferredLocale?: Locale;
    profession?: string;
    institution?: string;
    city?: string;
    phone?: string;
  }) => Promise<void>;
  recordAiUsage: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [locale, setLocaleState] = useState<Locale>('fr');
  const inFlightProfileRef = useRef<Map<string, Promise<UserProfile>>>(new Map());

  const ensureProfile = useCallback(async (firebaseUser: User, overrideDisplayName?: string): Promise<UserProfile> => {
    const uid = firebaseUser.uid;
    const inflight = inFlightProfileRef.current.get(uid);
    if (inflight) {
      return inflight;
    }

    const promise = (async (): Promise<UserProfile> => {
      const existing = await getUserProfile(uid);
      if (existing) return existing;
      return createInitialUserProfile({
        uid,
        email: firebaseUser.email || `${uid}@documind.local`,
        displayName:
          overrideDisplayName?.trim() ||
          firebaseUser.displayName ||
          firebaseUser.email?.split('@')[0] ||
          'Utilisateur',
        preferredLocale: 'fr',
      });
    })();

    inFlightProfileRef.current.set(uid, promise);
    try {
      return await promise;
    } finally {
      inFlightProfileRef.current.delete(uid);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const safetyTimer = window.setTimeout(() => {
      if (active) setAuthReady(true);
    }, 4000);

    const unsubscribe = onAuthStateChanged(
      auth,
      (nextUser) => {
        if (!active) return;
        window.clearTimeout(safetyTimer);
        setUser(nextUser);
        setAuthReady(true);

        if (nextUser) {
          void ensureProfile(nextUser)
            .then((userProf) => {
              if (!active) return;
              setProfile(userProf);
              if (userProf?.preferredLocale) {
                setLocaleState(userProf.preferredLocale);
              }
            })
            .catch((err) => {
              console.error('Failed to load user profile:', err);
              if (active) setProfile(null);
            });
        } else {
          setProfile(null);
        }
      },
      (err) => {
        console.error('Firebase Auth state error:', err);
        if (!active) return;
        window.clearTimeout(safetyTimer);
        setUser(null);
        setProfile(null);
        setAuthReady(true);
      },
    );

    return () => {
      active = false;
      window.clearTimeout(safetyTimer);
      unsubscribe();
    };
  }, [ensureProfile]);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    setUser(auth.currentUser);
    const p = await getUserProfile(auth.currentUser.uid);
    if (p) {
      setProfile(p);
      setLocaleState(p.preferredLocale);
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    const userProf = await ensureProfile(cred.user);
    setProfile(userProf);
  }, [ensureProfile]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    const userProf = await ensureProfile(cred.user);
    setProfile(userProf);
  }, [ensureProfile]);

  const registerWithEmail = useCallback(async (fullName: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (fullName.trim()) {
      await updateProfile(cred.user, { displayName: fullName.trim() });
    }
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Verification email dispatch shouldn't block account creation
    }
    const userProf = await ensureProfile(cred.user, fullName);
    setProfile(userProf);
  }, [ensureProfile]);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) throw new Error('Utilisateur non connecté.');
    await sendEmailVerification(auth.currentUser);
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
  }, []);

  const setLocale = useCallback((loc: Locale) => {
    setLocaleState(loc);
    if (auth.currentUser) {
      void updateUserProfileFields(auth.currentUser.uid, { preferredLocale: loc });
    }
  }, []);

  const saveProfileFields = useCallback(async (fields: {
    displayName?: string;
    preferredLocale?: Locale;
    profession?: string;
    institution?: string;
    city?: string;
    phone?: string;
  }) => {
    if (!auth.currentUser) return;
    await updateUserProfileFields(auth.currentUser.uid, fields);
    if (fields.displayName) {
      await updateProfile(auth.currentUser, { displayName: fields.displayName.trim() }).catch(() => undefined);
    }
    await refreshProfile();
  }, [refreshProfile]);

  const recordAiUsage = useCallback(async () => {
    if (!auth.currentUser) return;
    if (hasUnlimitedQuota(auth.currentUser)) {
      return;
    }
    await consumeOneAiQuota(auth.currentUser.uid);
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            aiUsedThisMonth: Math.min(prev.aiUsedThisMonth + 1, prev.aiQuotaLimit),
          }
        : prev,
    );
  }, []);

  const isAdmin = isSuperAdmin(user);
  const isUnlimited = hasUnlimitedQuota(user);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        profile,
        isAdmin,
        isUnlimited,
        locale,
        setLocale,
        refreshProfile,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        resendVerificationEmail,
        resetPassword,
        logout,
        saveProfileFields,
        recordAiUsage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
