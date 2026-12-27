import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Platform } from 'react-native';

import { signInWithGoogle } from '../features/auth/googleAuth';
import {
  fetchIsAdmin,
  fetchOrCreateProfile,
  updateProfile,
} from '../features/profile/profileApi';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const AuthContext = createContext(null);

/**
 * Auth/JWT failures from PostgREST (e.g. an expired or wrongly-signed stored
 * token: "No suitable key or wrong key type", PGRST301/401). These mean the
 * locally persisted session can never succeed, so it must be dropped instead
 * of being treated as a signed-in user without a profile.
 */
function isAuthError(error) {
  const status = error?.status ?? error?.statusCode;
  const message = error?.message ?? '';

  return (
    status === 401 ||
    error?.code === 'PGRST301' ||
    /no suitable key|wrong key type|invalid jwt|jwt expired|signature.*invalid|unauthorized/i.test(
      message,
    )
  );
}

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState(null);
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isAdminLoading, setIsAdminLoading] = useState(false);
  const lastUserId = useRef(null);
  const sessionRef = useRef(session);
  const profileRequest = useRef(0);
  const adminRequest = useRef(0);

  sessionRef.current = session;

  useEffect(() => {
    if (!supabase) {
      setIsLoading(false);
      return undefined;
    }

    let isMounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!isMounted) {
          return;
        }
        lastUserId.current = data.session?.user?.id ?? null;
        setSession(data.session ?? null);
        setIsLoading(false);
      })
      .catch(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      const nextUserId = nextSession?.user?.id ?? null;

      // Drop cached, user-specific data when the account changes.
      if (lastUserId.current && lastUserId.current !== nextUserId) {
        queryClient.clear();
      }

      lastUserId.current = nextUserId;
      setSession(nextSession ?? null);
      setIsLoading(false);
    });

    return () => {
      isMounted = false;
      data.subscription.unsubscribe();
    };
  }, [queryClient]);

  useEffect(() => {
    if (!supabase || Platform.OS === 'web') {
      return undefined;
    }

    supabase.auth.startAutoRefresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        supabase.auth.startAutoRefresh();
      } else {
        supabase.auth.stopAutoRefresh();
      }
    });

    return () => {
      subscription.remove();
      supabase.auth.stopAutoRefresh();
    };
  }, []);

  const refreshProfile = useCallback(async () => {
    const user = sessionRef.current?.user;

    if (!user || !supabase) {
      setProfile(null);
      setProfileError(null);
      setProfileLoading(false);
      return null;
    }

    const request = profileRequest.current + 1;
    profileRequest.current = request;
    setProfileLoading(true);
    setProfileError(null);

    try {
      const nextProfile = await fetchOrCreateProfile(user);

      if (profileRequest.current === request) {
        setProfile(nextProfile);
      }

      return nextProfile;
    } catch (error) {
      if (profileRequest.current === request) {
        setProfileError(error);
      }

      // The stored session's token is being rejected (expired/invalid key):
      // clear it locally so routing sends the user to sign-in instead of
      // treating them as signed-in-but-not-onboarded. Local scope only —
      // the server would reject the sign-out call with the same token.
      if (isAuthError(error)) {
        supabase.auth.signOut({ scope: 'local' }).catch(() => {});
      }

      return null;
    } finally {
      if (profileRequest.current === request) {
        setProfileLoading(false);
      }
    }
  }, []);

  const refreshAdmin = useCallback(async () => {
    const user = sessionRef.current?.user;

    if (!user || !supabase) {
      setIsAdmin(false);
      setIsAdminLoading(false);
      return false;
    }

    const request = adminRequest.current + 1;
    adminRequest.current = request;
    setIsAdminLoading(true);

    try {
      const nextIsAdmin = await fetchIsAdmin(user.id);

      if (adminRequest.current === request) {
        setIsAdmin(nextIsAdmin);
        setIsAdminLoading(false);
      }

      return nextIsAdmin;
    } catch (error) {
      // A missing admins table or a failed read must not break sign-in.
      if (adminRequest.current === request) {
        setIsAdmin(false);
        setIsAdminLoading(false);
      }

      return false;
    }
  }, []);

  useEffect(() => {
    // Clear user-specific state before loading the new user's profile so a
    // stale profile or error can never be treated as the active user's state.
    profileRequest.current += 1;
    adminRequest.current += 1;
    setProfile(null);
    setProfileError(null);
    setProfileLoading(false);
    setIsAdmin(false);
    setIsAdminLoading(Boolean(session?.user?.id));

    if (!session?.user?.id) {
      return;
    }

    refreshProfile();
    refreshAdmin();
  }, [session?.user?.id, refreshProfile, refreshAdmin]);

  const saveProfile = useCallback(async updates => {
    const user = sessionRef.current?.user;

    if (!user) {
      throw new Error('You must be signed in to update your profile.');
    }

    const nextProfile = await updateProfile(user.id, updates);
    setProfile(nextProfile);
    return nextProfile;
  }, []);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      isLoading,
      isConfigured: isSupabaseConfigured,
      signInWithGoogle,
      signOut: () => supabase?.auth.signOut(),
      profile,
      profileLoading,
      profileError,
      isAdmin,
      isAdminLoading,
      refreshAdmin,
      refreshProfile,
      saveProfile,
      isOnboarded: Boolean(profile?.onboarding_completed_at),
    }),
    [
      session,
      isLoading,
      profile,
      profileLoading,
      profileError,
      isAdmin,
      isAdminLoading,
      refreshAdmin,
      refreshProfile,
      saveProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }

  return context;
}
