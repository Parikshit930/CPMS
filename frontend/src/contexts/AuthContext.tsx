import React, { createContext, useContext, useEffect, useState } from 'react';
import { authApi } from '../lib/api';

type User = {
  id: number;
  email: string;
  full_name: string;
  role: 'student' | 'dept_admin' | 'super_admin';
  student_id?: string;
  course?: string;
  year?: string;
  department?: number;
  department_name?: string;
  auth_provider?: 'email' | 'google';
  avatar_url?: string;
  is_email_verified?: boolean;
  two_factor_enabled?: boolean;
  has_password?: boolean;
};

type AuthState = {
  user: User | null;
  loading: boolean;
  setUser: (u: User | null) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    const token = localStorage.getItem('access');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await authApi.me();
      setUser(data);
    } catch {
      setUser(null);
      localStorage.removeItem('access');
      localStorage.removeItem('refresh');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const logout = () => {
    const refresh = localStorage.getItem('refresh');
    if (refresh) {
      authApi.logout(refresh).catch(() => {});
    }
    setUser(null);
    localStorage.removeItem('access');
    localStorage.removeItem('refresh');
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, setUser, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
