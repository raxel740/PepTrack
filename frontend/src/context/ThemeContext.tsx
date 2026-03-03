import React, { createContext, useContext, useState, useEffect } from 'react';
import { useThemeStore, THEME_PRESETS, ThemeMode } from '../store/themeStore';
import { theme as defaultTheme, buildTheme } from '../utils/theme';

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
    const newTheme = buildTheme(themeMode, preset);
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
