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
  fetchOrCreateProfile,
  updateProfile,
} from '../features/profile/profileApi';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState(null);
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);
  const lastUserId = useRef(null);
  const sessionRef = useRef(session);
  const profileRequest = useRef(0);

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

      return null;
    } finally {
      if (profileRequest.current === request) {
        setProfileLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!session?.user?.id) {
      profileRequest.current += 1;
      setProfile(null);
      setProfileError(null);
      setProfileLoading(false);
      return;
    }

    refreshProfile();
  }, [session?.user?.id, refreshProfile]);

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
