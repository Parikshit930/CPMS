import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  authApi,
  clearAuthSession,
  getStoredSession,
  initApiBaseUrl,
  saveAuthSession,
} from '../lib/api';
import { registerExpoPushToken, setupNativeNotifications } from '../lib/notifications';

export type User = {
  id: number;
  email: string;
  full_name: string;
  role: 'student' | 'dept_admin' | 'super_admin';
  student_id?: string;
  course?: string;
  year?: string;
  department?: number | null;
  department_name?: string;
  avatar_url?: string;
  has_password?: boolean;
};

type AuthContextType = {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string, portal: 'student' | 'admin') => Promise<void>;
  signInWithGoogle: (accessToken: string, portal: 'student' | 'admin') => Promise<void>;
  completeExternalSession: (access: string, refresh: string) => Promise<void>;
  signUpStudent: (data: {
    email: string;
    full_name: string;
    password: string;
    password_confirm: string;
    student_id?: string;
  }) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await authApi.me();
      setUser(res.data);
      const sess = await getStoredSession();
      if (sess.access && sess.refresh) {
        await saveAuthSession(sess.access, sess.refresh, res.data);
      }
    } catch {
      // Keep cached user if offline, only clear if session was wiped
      const sess = await getStoredSession();
      if (!sess.access && !sess.refresh) {
        setUser(null);
      }
    }
  }, []);

  useEffect(() => {
    (async () => {
      await initApiBaseUrl();
      setupNativeNotifications().catch(() => {});
      const sess = await getStoredSession();
      if (sess.user && sess.access) {
        // Restore persistent login immediately without prompting again
        setUser(sess.user as User);
        setLoading(false);
        refreshUser();
        registerExpoPushToken().catch(() => {});
      } else {
        setLoading(false);
      }
    })();
  }, [refreshUser]);

  const signIn = async (email: string, password: string, portal: 'student' | 'admin') => {
    const res = await authApi.login(email.trim().toLowerCase(), password, portal);
    await saveAuthSession(res.data.access, res.data.refresh, res.data.user);
    setUser(res.data.user);
    registerExpoPushToken().catch(() => {});
  };

  const signInWithGoogle = async (accessToken: string, portal: 'student' | 'admin') => {
    const res = await authApi.googleLogin(accessToken, portal);
    await saveAuthSession(res.data.access, res.data.refresh, res.data.user);
    setUser(res.data.user);
    registerExpoPushToken().catch(() => {});
  };

  const completeExternalSession = async (access: string, refresh: string) => {
    await saveAuthSession(access, refresh, {});
    const res = await authApi.me();
    await saveAuthSession(access, refresh, res.data);
    setUser(res.data);
    registerExpoPushToken().catch(() => {});
  };

  const signUpStudent = async (data: {
    email: string;
    full_name: string;
    password: string;
    password_confirm: string;
    student_id?: string;
  }) => {
    const res = await authApi.registerStudent(data);
    await saveAuthSession(res.data.access, res.data.refresh, res.data.user);
    setUser(res.data.user);
    registerExpoPushToken().catch(() => {});
  };

  const signOut = async () => {
    const sess = await getStoredSession();
    try {
      await authApi.logout(sess.refresh);
    } catch {
      // ignore network errors on logout
    }
    await clearAuthSession();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signInWithGoogle, completeExternalSession, signUpStudent, signOut, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
