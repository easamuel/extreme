import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';

export type UserRole = 'STUDENT' | 'TUTOR' | 'ADMIN';
export type Track =
  | 'AI_SOFTWARE_DEVELOPMENT'
  | 'AI_AUTOMATION'
  | 'PRODUCT_MANAGEMENT'
  | 'NO_CODE_WEB_DEVELOPMENT'
  | 'FRONTEND_WEB_DEVELOPMENT'
  | 'BACKEND_WEB_DEVELOPMENT'
  | 'SOCIAL_MEDIA_MANAGEMENT';
export type EnrollmentStatus = 'PENDING_PAYMENT' | 'ACTIVE' | 'SUSPENDED' | 'GRADUATED';

export const TRACK_LABELS: Record<Track, string> = {
  AI_SOFTWARE_DEVELOPMENT: 'AI Software Development',
  AI_AUTOMATION: 'AI Automation',
  PRODUCT_MANAGEMENT: 'Product Management',
  NO_CODE_WEB_DEVELOPMENT: 'No-Code Web Development',
  FRONTEND_WEB_DEVELOPMENT: 'Frontend Development',
  BACKEND_WEB_DEVELOPMENT: 'Backend Development',
  SOCIAL_MEDIA_MANAGEMENT: 'Social Media Management',
};

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  whatsappNumber: string;
  role: UserRole;
  track: Track;
  enrollmentStatus: EnrollmentStatus;
  cohortId: string | null;
  emailVerifiedAt?: string | null;
  accessBlockedReason?: string | null;
  cohort?: {
    id: string;
    name: string;
    code: string;
    track: Track;
    tuitionAmountNgn: number;
    startDate?: string;
    endDate?: string;
    slackOrDiscordUrl?: string | null;
  } | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  impersonating: boolean;
  refreshUser: () => Promise<AuthUser | null>;
  stopImpersonation: () => Promise<AuthUser | null>;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: {
    fullName: string;
    email: string;
    phoneNumber: string;
    whatsappNumber?: string;
    password: string;
    track: Track;
    cohortId?: string;
    scholarship?: boolean;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [impersonating, setImpersonating] = useState(false);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiRequest<{
        authenticated: boolean;
        user: AuthUser | null;
        impersonating?: boolean;
      }>('/auth/session', { skipAuthRefresh: true });
      setUser(res.user ?? null);
      setImpersonating(Boolean(res.impersonating));
      return res.user ?? null;
    } catch {
      setUser(null);
      setImpersonating(false);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const stopImpersonation = useCallback(async () => {
    const res = await apiRequest<{ restored: boolean; user: AuthUser }>('/auth/stop-impersonation', {
      method: 'POST',
    });
    setUser(res.user);
    setImpersonating(false);
    return res.user;
  }, []);

  const login = async (email: string, password: string) => {
    const res = await apiRequest<{ user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setUser(res.user);
    setImpersonating(false);
    return res.user;
  };

  const register = async (payload: {
    fullName: string;
    email: string;
    phoneNumber: string;
    whatsappNumber?: string;
    password: string;
    track: Track;
    cohortId?: string;
    scholarship?: boolean;
  }) => {
    const res = await apiRequest<{ user: AuthUser }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setUser(res.user);
    setImpersonating(false);
    return res.user;
  };

  const logout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      setImpersonating(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, impersonating, refreshUser, stopImpersonation, login, register, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
