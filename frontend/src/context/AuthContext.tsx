'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { RegisterAuthResult, SelectableRole, User, UserRole } from '@/types';
import { api } from '@/lib/api';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  role: UserRole | null;
  login: (credentials: {
    email: string;
    password: string;
    phone?: string;
    rememberMe?: boolean;
    selectedRole?: SelectableRole;
  }) => Promise<User>;
  register: (userData: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    selectedRole?: SelectableRole;
    requestedSubRole?: 'HR' | 'RECRUITER';
    invitationCode?: string;
    approvalNotes?: string;
    verificationCode?: string;
  }) => Promise<RegisterAuthResult>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async (): Promise<User | null> => {
    try {
      const userData = await api.getCurrentUser();
      setUser(userData);
      return userData;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    // Clean up any legacy localStorage tokens from older versions
    if (typeof window !== 'undefined') {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_user');
    }

    refreshUser().finally(() => {
      setIsLoading(false);
    });
  }, [refreshUser]);

  const login = async (credentials: {
    email: string;
    password: string;
    phone?: string;
    rememberMe?: boolean;
    selectedRole?: SelectableRole;
  }): Promise<User> => {
    const res = await api.login(credentials);
    setUser(res.user);
    return res.user;
  };

  const register = async (userData: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
    selectedRole?: SelectableRole;
    requestedSubRole?: 'HR' | 'RECRUITER';
    invitationCode?: string;
    approvalNotes?: string;
    verificationCode?: string;
  }): Promise<RegisterAuthResult> => {
    const res = await api.register(userData);
    if (!res.pendingApproval && res.token) {
      setUser(res.user);
    }
    return res;
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network errors on logout and clear local session state
    } finally {
      setUser(null);
      if (typeof window !== 'undefined') {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_user');
        window.location.href = '/login';
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        role: user?.role || null,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
