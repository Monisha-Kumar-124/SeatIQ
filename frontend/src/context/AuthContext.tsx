import React, { createContext, useContext, useEffect, useState } from 'react';
import { authService } from '../services/api';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    student_id?: string;
    department?: string;
    year?: string;
    selected_route_id?: number | null;
  }) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  setUser: (u: User | null) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('seatiq_token'));
  const [user, setUserState] = useState<User | null>(() => {
    const cached = localStorage.getItem('seatiq_user');
    try {
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState<boolean>(!!localStorage.getItem('seatiq_token'));

  const setUser = (u: User | null) => {
    setUserState(u);
    if (u) {
      localStorage.setItem('seatiq_user', JSON.stringify(u));
    } else {
      localStorage.removeItem('seatiq_user');
    }
  };

  useEffect(() => {
    const t = localStorage.getItem('seatiq_token');
    if (!t) {
      setLoading(false);
      return;
    }
    authService
      .me()
      .then((u) => {
        setUser(u);
        setToken(t);
      })
      .catch(() => {
        localStorage.removeItem('seatiq_token');
        localStorage.removeItem('seatiq_user');
        setToken(null);
        setUserState(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const res = await authService.login(email, password);
    localStorage.setItem('seatiq_token', res.access_token);
    setToken(res.access_token);
    setUser(res.user);
    return res.user;
  };

  const register = async (payload: {
    name: string;
    email: string;
    password: string;
    student_id?: string;
    department?: string;
    year?: string;
    selected_route_id?: number | null;
  }) => {
    const res = await authService.register(payload);
    localStorage.setItem('seatiq_token', res.access_token);
    setToken(res.access_token);
    setUser(res.user);
    return res.user;
  };

  const logout = () => {
    localStorage.removeItem('seatiq_token');
    localStorage.removeItem('seatiq_user');
    setToken(null);
    setUserState(null);
  };

  const refreshUser = async () => {
    const u = await authService.me();
    setUser(u);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, refreshUser, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
