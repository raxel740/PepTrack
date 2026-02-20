import { useThemeStore, THEME_PRESETS } from '../store/themeStore';

const baseTheme = {
  colors: {
    background: '#0A0A0A',
    card: '#141414',
    cardElevated: '#1E1E1E',
    glass: 'rgba(255,255,255,0.04)',
    glassBorder: 'rgba(255,255,255,0.08)',
    glassHover: 'rgba(255,255,255,0.06)',
    accent: '#00D4FF',
    accentDark: '#00A3C4',
    text: '#FFFFFF',
    textSecondary: '#9A9A9A',
    textMuted: '#555555',
    success: '#00FF88',
    error: '#FF4444',
    warning: '#FFB800',
    border: '#1E1E1E',
    inputBg: '#111111',
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },
  borderRadius: {
    none: 0,
    sm: 4,
    md: 8,
    lg: 12,
    xl: 16,
    full: 999,
  },
  fontSize: {
    xs: 10,
    sm: 12,
    md: 14,
    lg: 16,
    xl: 18,
    xxl: 24,
    xxxl: 32,
  },
};

// Static theme for imports that don't use hooks (StyleSheet.create, etc.)
// This is a default that gets overridden at runtime by getTheme()
export const theme = baseTheme;

// Dynamic theme getter - call this inside components
export function getTheme() {
  const preset = useThemeStore.getState().getPreset();
  return {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      accent: preset.accent,
      accentDark: preset.accentDark,
      success: preset.success,
      warning: preset.warning,
    },
  };
}

// Hook for reactive theme in components
export function useTheme() {
  const presetId = useThemeStore((s) => s.activePresetId);
  const preset = THEME_PRESETS.find(p => p.id === presetId) || THEME_PRESETS[0];
  return {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      accent: preset.accent,
      accentDark: preset.accentDark,
      success: preset.success,
      warning: preset.warning,
    },
  };
}
