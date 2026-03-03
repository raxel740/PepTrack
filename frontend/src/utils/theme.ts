import { useThemeStore, THEME_PRESETS, ThemeMode } from '../store/themeStore';

const darkColors = {
  background: '#050508',
  backgroundSecondary: '#0A0A0F',
  card: '#0D0D12',
  cardElevated: '#141419',
  cardHover: '#18181F',
  glass: 'rgba(255,255,255,0.03)',
  glassMedium: 'rgba(255,255,255,0.05)',
  glassStrong: 'rgba(255,255,255,0.08)',
  glassBorder: 'rgba(255,255,255,0.06)',
  glassBorderStrong: 'rgba(255,255,255,0.12)',
  glassHover: 'rgba(255,255,255,0.08)',
  accent: '#00E676',
  accentDark: '#00C853',
  accentGlow: 'rgba(0,230,118,0.15)',
  accentBorder: 'rgba(0,230,118,0.25)',
  text: '#FFFFFF',
  textPrimary: '#F0F0F5',
  textSecondary: '#8A8A95',
  textMuted: '#4A4A55',
  textDim: '#2A2A35',
  success: '#00E676',
  successDark: '#00C853',
  successGlow: 'rgba(0,230,118,0.12)',
  error: '#FF4466',
  errorDark: '#CC3355',
  errorGlow: 'rgba(255,68,102,0.12)',
  warning: '#FFB800',
  warningDark: '#CC9400',
  warningGlow: 'rgba(255,184,0,0.12)',
  border: '#1A1A22',
  borderLight: '#252530',
  divider: 'rgba(255,255,255,0.04)',
  inputBg: '#0A0A0F',
  inputBorder: 'rgba(255,255,255,0.08)',
  inputFocus: 'rgba(0,230,118,0.3)',
  info: '#38BDF8',
};

const lightColors = {
  background: '#F4F4F7',
  backgroundSecondary: '#EAEAEF',
  card: '#FFFFFF',
  cardBg: '#FFFFFF',
  cardElevated: '#FFFFFF',
  cardHover: '#F0F0F5',
  glass: 'rgba(0,0,0,0.03)',
  glassMedium: 'rgba(0,0,0,0.05)',
  glassStrong: 'rgba(0,0,0,0.07)',
  glassBorder: 'rgba(0,0,0,0.08)',
  glassBorderStrong: 'rgba(0,0,0,0.14)',
  glassHover: 'rgba(0,0,0,0.06)',
  accent: '#00C853',
  accentDark: '#00A843',
  accentGlow: 'rgba(0,200,83,0.12)',
  accentBorder: 'rgba(0,200,83,0.25)',
  text: '#1A1A2E',
  textPrimary: '#2A2A3E',
  textSecondary: '#6A6A7E',
  textMuted: '#9A9AAE',
  textDim: '#C0C0CE',
  success: '#00C853',
  successDark: '#00A843',
  successGlow: 'rgba(0,200,83,0.1)',
  error: '#E53E5E',
  errorDark: '#CC3050',
  errorGlow: 'rgba(229,62,94,0.1)',
  warning: '#E6A700',
  warningDark: '#CC9400',
  warningGlow: 'rgba(230,167,0,0.1)',
  border: '#DDDDE5',
  borderLight: '#E8E8F0',
  divider: 'rgba(0,0,0,0.05)',
  inputBg: '#FFFFFF',
  inputBorder: 'rgba(0,0,0,0.1)',
  inputFocus: 'rgba(0,200,83,0.25)',
  info: '#0EA5E9',
};

const sharedNonColors = {
  spacing: {
    xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48,
  },
  borderRadius: {
    none: 0, xs: 4, sm: 8, md: 12, lg: 14, xl: 18, xxl: 24, full: 999,
  },
  fontSize: {
    xxs: 9, xs: 10, sm: 12, md: 14, lg: 16, xl: 18, xxl: 24, xxxl: 32, hero: 40,
  },
  shadows: {
    sm: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 4, elevation: 2 },
    md: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 8, elevation: 4 },
    lg: { shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.5, shadowRadius: 16, elevation: 8 },
    glow: (color: string) => ({ shadowColor: color, shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 6 }),
  },
};

function buildTheme(mode: ThemeMode, accentOverrides?: { accent: string; accentDark: string; success: string; warning: string }) {
  const colors = mode === 'light' ? { ...lightColors } : { ...darkColors };
  if (accentOverrides) {
    colors.accent = accentOverrides.accent;
    colors.accentDark = accentOverrides.accentDark;
    colors.success = accentOverrides.success;
    colors.warning = accentOverrides.warning;
  }
  return { colors, ...sharedNonColors };
}

// Static theme for StyleSheet.create (default dark)
export const theme = buildTheme('dark');

// Dynamic theme getter
export function getTheme() {
  const state = useThemeStore.getState();
  const preset = state.getPreset();
  return buildTheme(state.themeMode, preset);
}

// Reactive hook using Zustand store
export function useTheme() {
  // Subscribe to both values to ensure re-render on change
  const { activePresetId, themeMode } = useThemeStore((s) => ({ 
    activePresetId: s.activePresetId, 
    themeMode: s.themeMode 
  }));
  const preset = THEME_PRESETS.find(p => p.id === activePresetId) || THEME_PRESETS[0];
  return buildTheme(themeMode, preset);
}

// Re-export the context hook for components that need guaranteed re-render
export { useThemeContext } from '../context/ThemeContext';
