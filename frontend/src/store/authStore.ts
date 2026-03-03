import { create } from 'zustand';
import { User } from '../types';
import { authAPI } from '../services/api';

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName: string) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  updateProfile: (updates: Partial<User>) => Promise<void>;
  setUser: (user: User) => void;
  setToken: (token: string) => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  
  login: async (email: string, password: string) => {
    const response = await authAPI.login(email, password);
    set({ user: response.user, isAuthenticated: true });
  },
  
  register: async (email: string, password: string, displayName: string) => {
    const response = await authAPI.register(email, password, displayName);
    set({ user: response.user, isAuthenticated: true });
  },
  
  logout: async () => {
    await authAPI.logout();
    set({ user: null, isAuthenticated: false });
  },
  
  checkAuth: async () => {
    set({ isLoading: true });
    try {
      const isLoggedIn = await authAPI.isLoggedIn();
      if (isLoggedIn) {
        const user = await authAPI.getMe();
        set({ user, isAuthenticated: true, isLoading: false });
      } else {
        set({ user: null, isAuthenticated: false, isLoading: false });
      }
    } catch (error) {
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },
  
  updateProfile: async (updates: Partial<User>) => {
    const updatedUser = await authAPI.updateProfile(updates);
    set({ user: updatedUser });
  },
  
  setUser: (user: User) => {
    set({ user, isAuthenticated: true });
  },

  setToken: async (token: string) => {
    const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
    await AsyncStorage.setItem('auth_token', token);
  },
}));
