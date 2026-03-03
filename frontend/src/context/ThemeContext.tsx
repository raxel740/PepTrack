import React, { createContext, useContext, useState, useEffect } from 'react';
import { useThemeStore, THEME_PRESETS, ThemeMode } from '../store/themeStore';

// Inline color definitions to avoid circular imports
const darkColors = {
  background: '#050508',
  backgroundSecondary: '#0A0A10',
  card: '#0E0E14',
  cardBg: '#0E0E14',
  text: '#FFFFFF',
  textPrimary: '#F0F0F5',
  textSecondary: '#8A8A95',
  textMuted: '#5A5A65',
  accent: '#00E676',
  glass: 'rgba(255,255,255,0.04)',
  glassBorder: 'rgba(255,255,255,0.08)',
  divider: 'rgba(255,255,255,0.06)',
  success: '#00E676',
  error: '#FF5252',
  warning: '#FFC107',
};

const lightColors = {
  background: '#F4F4F7',
  backgroundSecondary: '#EAEAEF',
  card: '#FFFFFF',
  cardBg: '#FFFFFF',
  text: '#1A1A2E',
  textPrimary: '#2A2A3E',
  textSecondary: '#6A6A7E',
  textMuted: '#9A9AAE',
  accent: '#00C853',
  glass: 'rgba(0,0,0,0.03)',
  glassBorder: 'rgba(0,0,0,0.08)',
  divider: 'rgba(0,0,0,0.05)',
  success: '#00C853',
  error: '#E53E5E',
  warning: '#E6A700',
};

const buildContextTheme = (mode: ThemeMode, accentOverrides?: any) => {
  const colors = mode === 'light' ? { ...lightColors } : { ...darkColors };
  if (accentOverrides) {
    colors.accent = accentOverrides.accent;
    colors.success = accentOverrides.success;
    colors.warning = accentOverrides.warning;
  }
  return { colors };
};

const defaultTheme = buildContextTheme('dark');

// Create context with default theme
const ThemeContext = createContext(defaultTheme);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { activePresetId, themeMode, loadPreset, isLoaded } = useThemeStore();
  const [currentTheme, setCurrentTheme] = useState(defaultTheme);
  
  // Load preset on mount
  useEffect(() => {
    loadPreset();
  }, []);
  
  // Update theme when mode or preset changes
  useEffect(() => {
    const preset = THEME_PRESETS.find(p => p.id === activePresetId) || THEME_PRESETS[0];
    const newTheme = buildContextTheme(themeMode, preset);
    console.log('[ThemeContext] Theme updated:', themeMode, newTheme.colors.text);
    setCurrentTheme(newTheme);
  }, [activePresetId, themeMode]);
  
  return (
    <ThemeContext.Provider value={currentTheme}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useThemeContext() {
  return useContext(ThemeContext);
}
