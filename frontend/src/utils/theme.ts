import { useThemeStore, THEME_PRESETS } from '../store/themeStore';

const baseTheme = {
  colors: {
    background: '#050508',
    backgroundSecondary: '#0A0A0F',
    card: '#0D0D12',
    cardElevated: '#141419',
    cardHover: '#18181F',
    // Enhanced glass system
    glass: 'rgba(255,255,255,0.03)',
    glassMedium: 'rgba(255,255,255,0.05)',
    glassStrong: 'rgba(255,255,255,0.08)',
    glassBorder: 'rgba(255,255,255,0.06)',
    glassBorderStrong: 'rgba(255,255,255,0.12)',
    glassHover: 'rgba(255,255,255,0.08)',
    // Accent colors - Updated to match logo green
    accent: '#00E676',
    accentDark: '#00C853',
    accentGlow: 'rgba(0,230,118,0.15)',
    accentBorder: 'rgba(0,230,118,0.25)',
    // Text hierarchy
    text: '#FFFFFF',
    textPrimary: '#F0F0F5',
    textSecondary: '#8A8A95',
    textMuted: '#4A4A55',
    textDim: '#2A2A35',
    // Status colors
    success: '#00E676',
    successDark: '#00C853',
    successGlow: 'rgba(0,230,118,0.12)',
    error: '#FF4466',
    errorDark: '#CC3355',
    errorGlow: 'rgba(255,68,102,0.12)',
    warning: '#FFB800',
    warningDark: '#CC9400',
    warningGlow: 'rgba(255,184,0,0.12)',
    // Borders & dividers
    border: '#1A1A22',
    borderLight: '#252530',
    divider: 'rgba(255,255,255,0.04)',
    // Input specific
    inputBg: '#0A0A0F',
    inputBorder: 'rgba(255,255,255,0.08)',
    inputFocus: 'rgba(0,230,118,0.3)',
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
    xs: 4,
    sm: 8,
    md: 12,
    lg: 14,
    xl: 18,
    xxl: 24,
    full: 999,
  },
  fontSize: {
    xxs: 9,
    xs: 10,
    sm: 12,
    md: 14,
    lg: 16,
    xl: 18,
    xxl: 24,
    xxxl: 32,
    hero: 40,
  },
  shadows: {
    sm: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 4,
      elevation: 2,
    },
    md: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.4,
      shadowRadius: 8,
      elevation: 4,
    },
    lg: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.5,
      shadowRadius: 16,
      elevation: 8,
    },
    glow: (color: string) => ({
      shadowColor: color,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.4,
      shadowRadius: 12,
      elevation: 6,
    }),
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
