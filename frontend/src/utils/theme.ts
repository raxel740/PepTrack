import { useThemeStore, THEME_PRESETS } from '../store/themeStore';

const baseTheme = {
  colors: {
    background: '#0D0D0D',
    card: '#1A1A1A',
    cardElevated: '#242424',
    accent: '#00D4FF',
    accentDark: '#00A3C4',
    text: '#FFFFFF',
    textSecondary: '#A0A0A0',
    textMuted: '#666666',
    success: '#00FF88',
    error: '#FF4444',
    warning: '#FFB800',
    border: '#333333',
    inputBg: '#1A1A1A',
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
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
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
