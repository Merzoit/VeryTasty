'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import type { OTPResponse, User } from '@/lib/types';
import {
  getUserProfile,
  refreshAccessToken,
  logout as logoutApi,
} from '@/lib/api-client';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (phone: string, otpCode: string, deviceInfo?: string) => Promise<{ userCreated: boolean }>;
  requestOtp: (phone: string, deviceInfo?: string) => Promise<OTPResponse>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  token: null,
  isLoading: true,
  login: async () => ({ userCreated: false }),
  requestOtp: async () => ({ status: '', message: '' }),
  refreshProfile: async () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Initialize auth state from localStorage
  useEffect(() => {
    const initAuth = async () => {
      console.log('[AUTH] Initializing auth...');
      
      const storedToken = localStorage.getItem('access_token');
      const storedRefresh = localStorage.getItem('refresh_token');
      
      console.log('[AUTH] Stored token:', storedToken ? 'YES' : 'NO');
      console.log('[AUTH] Stored refresh:', storedRefresh ? 'YES' : 'NO');
      
      if (!storedToken) {
        console.log('[AUTH] No token found, user is guest');
        setIsLoading(false);
        return;
      }

      try {
        console.log('[AUTH] Trying to get user profile with stored token...');
        // Сначала пробуем валидный токен
        const profile = await getUserProfile();
        console.log('[AUTH] Profile loaded successfully:', profile);
        setUser(profile);
        setToken(storedToken);
      } catch (error) {
        console.warn('[AUTH] Access token invalid, attempting refresh...');
        console.error('[AUTH] Error:', error);
        
        // Токен истёк, пробуем обновить
        if (storedRefresh) {
          try {
            console.log('[AUTH] Refreshing token...');
            const refreshed = await refreshAccessToken(storedRefresh);
            console.log('[AUTH] Token refreshed successfully');
            localStorage.setItem('access_token', refreshed.access_token);
            setToken(refreshed.access_token);
            const newProfile = await getUserProfile();
            console.log('[AUTH] New profile loaded:', newProfile);
            setUser(newProfile);
          } catch (refreshError) {
            console.error('[AUTH] Token refresh failed, clearing session:', refreshError);
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');
            setUser(null);
            setToken(null);
          }
        } else {
          console.log('[AUTH] No refresh token, clearing session');
          localStorage.removeItem('access_token');
          setUser(null);
          setToken(null);
        }
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();
  }, []);

  const login = async (phone: string, otpCode: string, deviceInfo = '') => {
    const { verifyOtp } = await import('@/lib/api-client');
    const response = await verifyOtp(phone, otpCode, deviceInfo);

    localStorage.setItem('access_token', response.access_token);
    localStorage.setItem('refresh_token', response.refresh_token);
    setToken(response.access_token);
    setUser(response.user);
    return { userCreated: Boolean(response.user_created) };
  };

  const requestOtp = async (phone: string, deviceInfo = '') => {
    const { requestOtp: requestOtpApi } = await import('@/lib/api-client');
    return requestOtpApi(phone, deviceInfo);
  };

  const refreshProfile = async () => {
    const profile = await getUserProfile();
    setUser(profile);
  };

  const logout = async () => {
    const refreshToken = localStorage.getItem('refresh_token');
    if (refreshToken) {
      try {
        await logoutApi(refreshToken);
      } catch (error) {
        console.error('Logout error:', error);
      }
    }

    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, token, isLoading, login, requestOtp, refreshProfile, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
