import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Web-safe storage helper that uses localStorage directly for web
const storage = {
  setItem: async (key: string, value: string) => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      localStorage.setItem(key, value);
    } else {
      await AsyncStorage.setItem(key, value);
    }
  },
  getItem: async (key: string): Promise<string | null> => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      return localStorage.getItem(key);
    } else {
      return await AsyncStorage.getItem(key);
    }
  }
};

export type ThemeMode = 'dark' | 'light';

export interface ThemePreset {
  id: string;
  name: string;
  accent: string;
  accentDark: string;
  success: string;
  warning: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  { id: 'peptrack', name: 'PepTrack', accent: '#00E676', accentDark: '#00C853', success: '#00E676', warning: '#FFB800' },
  { id: 'cyan', name: 'Cyan Ice', accent: '#00D4FF', accentDark: '#00A3C4', success: '#00FF88', warning: '#FFB800' },
  { id: 'emerald', name: 'Emerald', accent: '#10B981', accentDark: '#059669', success: '#34D399', warning: '#FBBF24' },
  { id: 'violet', name: 'Violet', accent: '#8B5CF6', accentDark: '#7C3AED', success: '#A78BFA', warning: '#F59E0B' },
  { id: 'rose', name: 'Rose', accent: '#F43F5E', accentDark: '#E11D48', success: '#FB7185', warning: '#FBBF24' },
  { id: 'amber', name: 'Amber', accent: '#F59E0B', accentDark: '#D97706', success: '#FBBF24', warning: '#FB923C' },
  { id: 'sky', name: 'Sky Blue', accent: '#38BDF8', accentDark: '#0EA5E9', success: '#22D3EE', warning: '#FACC15' },
  { id: 'lime', name: 'Lime', accent: '#84CC16', accentDark: '#65A30D', success: '#A3E635', warning: '#EAB308' },
];

interface ThemeState {
  activePresetId: string;
  themeMode: ThemeMode;
  isLoaded: boolean;
  getPreset: () => ThemePreset;
  setPreset: (id: string) => void;
  setThemeMode: (mode: ThemeMode) => void;
  loadPreset: () => Promise<void>;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  activePresetId: 'peptrack',
  themeMode: 'dark',
  isLoaded: false,

  getPreset: () => {
    return THEME_PRESETS.find(p => p.id === get().activePresetId) || THEME_PRESETS[0];
  },

  setPreset: (id: string) => {
    set({ activePresetId: id });
    storage.setItem('theme_preset', id);
  },

  setThemeMode: (mode: ThemeMode) => {
    set({ themeMode: mode });
    storage.setItem('theme_mode', mode);
  },

  loadPreset: async () => {
    try {
      const stored = await storage.getItem('theme_preset');
      if (stored && THEME_PRESETS.some(p => p.id === stored)) {
        set({ activePresetId: stored });
      }
      const mode = await storage.getItem('theme_mode');
      console.log('[ThemeStore] Loaded theme_mode from storage:', mode);
      if (mode === 'dark' || mode === 'light') {
        set({ themeMode: mode, isLoaded: true });
      } else {
        set({ isLoaded: true });
      }
    } catch (error) {
      console.error('[ThemeStore] Error loading theme:', error);
      set({ isLoaded: true });
    }
  },
}));
