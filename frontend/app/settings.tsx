import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  Platform,
  Animated,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { theme, useTheme, lightColors, darkColors } from '../src/utils/theme';
import { useAuthStore } from '../src/store/authStore';
import { useThemeStore, THEME_PRESETS } from '../src/store/themeStore';
import { usePasscodeStore } from '../src/store/passcodeStore';
import { useSubscriptionStore } from '../src/store/subscriptionStore';
import { PasscodePad } from '../src/components/PasscodePad';
import { 
  getScheduledNotifications, 
  cancelAllNotifications,
  registerForPushNotifications 
} from '../src/services/notifications';

interface NotificationSettings {
  doseReminders: boolean;
  nudgeReminders: boolean;
  motivationAlerts: boolean;
  socialNotifications: boolean;
}

function SettingRow({ 
  icon, 
  iconColor, 
  label, 
  description, 
  value, 
  onToggle,
  isLast = false,
  accent,
  textColor,
  textMutedColor,
  glassColor,
  dividerColor,
}: {
  icon: string;
  iconColor: string;
  label: string;
  description?: string;
  value: boolean;
  onToggle: () => void;
  isLast?: boolean;
  accent: string;
  textColor: string;
  textMutedColor: string;
  glassColor: string;
  dividerColor: string;
}) {
  return (
    <View style={[styles.settingRow, isLast && styles.settingRowLast, { borderBottomColor: dividerColor }]}>
      <View style={styles.settingIconBox}>
        <Ionicons name={icon as any} size={18} color={iconColor} />
      </View>
      <View style={styles.settingContent}>
        <Text style={{ color: textColor, fontSize: 14, fontWeight: '500' }}>{label}</Text>
        {description && <Text style={{ color: textMutedColor, fontSize: 11, marginTop: 2 }}>{description}</Text>}
      </View>
      <Switch
        value={value}
        onValueChange={onToggle}
        trackColor={{ false: glassColor, true: accent + '60' }}
        thumbColor={value ? accent : textMutedColor}
        ios_backgroundColor={glassColor}
      />
    </View>
  );
}

function ActionRow({
  icon,
  iconColor,
  label,
  badge,
  onPress,
  isLast = false,
  destructive = false,
  textColor,
  textMutedColor,
  dividerColor,
  errorColor,
}: {
  icon: string;
  iconColor: string;
  label: string;
  badge?: string;
  onPress: () => void;
  isLast?: boolean;
  destructive?: boolean;
  textColor: string;
  textMutedColor: string;
  dividerColor: string;
  errorColor: string;
}) {
  return (
    <TouchableOpacity 
      style={[styles.settingRow, isLast && styles.settingRowLast, { borderBottomColor: dividerColor }]} 
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.settingIconBox}>
        <Ionicons name={icon as any} size={18} color={iconColor} />
      </View>
      <View style={styles.settingContent}>
        <Text style={{ color: destructive ? errorColor : textColor, fontSize: 14, fontWeight: '500' }}>{label}</Text>
      </View>
      {badge && (
        <View style={[styles.badgeContainer, { backgroundColor: errorColor }]}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      )}
      <Ionicons name="chevron-forward" size={16} color={textMutedColor} />
    </TouchableOpacity>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  // Get themeMode directly to ensure re-render when it changes
  const themeMode = useThemeStore((s) => s.themeMode);
  const activePresetId = useThemeStore((s) => s.activePresetId);
  const setPreset = useThemeStore((s) => s.setPreset);
  const setThemeMode = useThemeStore((s) => s.setThemeMode);
  
  // Build theme directly from current state
  const t = React.useMemo(() => {
    const preset = THEME_PRESETS.find(p => p.id === activePresetId) || THEME_PRESETS[0];
    const colors = themeMode === 'light' ? lightColors : darkColors;
    console.log('[Settings] Building theme for mode:', themeMode, 'text color:', colors.text);
    return { colors: { ...colors, accent: preset.accent, accentDark: preset.accentDark, success: preset.success, warning: preset.warning } };
  }, [themeMode, activePresetId]);
  
  const { user, updateProfile, logout } = useAuthStore();
  const { isEnabled: passcodeEnabled, enablePasscode, disablePasscode, verifyPasscode, loadPasscodeState } = usePasscodeStore();
  const { status: subStatus, purchaseSubscription, restorePurchase, loadSubscriptionState } = useSubscriptionStore();
  const [settings, setSettings] = useState<NotificationSettings>({
    doseReminders: true,
    nudgeReminders: true,
    motivationAlerts: true,
    socialNotifications: true,
  });
  const [syringeSize, setSyringeSize] = useState<'0.5' | '1'>('0.5');
  const [units, setUnits] = useState<'mcg' | 'mg'>('mcg');
  const [scheduledCount, setScheduledCount] = useState(0);
  const [fadeAnim] = useState(new Animated.Value(0));

  // Passcode state
  const [showPasscodeModal, setShowPasscodeModal] = useState(false);
  const [passcodeMode, setPasscodeMode] = useState<'setup' | 'confirm' | 'verify'>('setup');
  const [tempPin, setTempPin] = useState('');
  const [passcodeError, setPasscodeError] = useState('');

  useEffect(() => {
    loadSettings();
    loadScheduledNotifications();
    loadPasscodeState();
    loadSubscriptionState();
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 400,
      useNativeDriver: true,
    }).start();
  }, []);

  const loadSettings = async () => {
    try {
      const stored = await AsyncStorage.getItem('notificationSettings');
      if (stored) setSettings(JSON.parse(stored));
      const storedSyringe = await AsyncStorage.getItem('syringeSize');
      if (storedSyringe) setSyringeSize(storedSyringe as '0.5' | '1');
      const storedUnits = await AsyncStorage.getItem('units');
      if (storedUnits) setUnits(storedUnits as 'mcg' | 'mg');
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
  };

  const loadScheduledNotifications = async () => {
    if (Platform.OS !== 'web') {
      const scheduled = await getScheduledNotifications();
      setScheduledCount(scheduled.length);
    }
  };

  const saveSettings = async (newSettings: NotificationSettings) => {
    try {
      await AsyncStorage.setItem('notificationSettings', JSON.stringify(newSettings));
      setSettings(newSettings);
    } catch (error) {
      console.error('Failed to save settings:', error);
    }
  };

  const toggleSetting = (key: keyof NotificationSettings) => {
    const newSettings = { ...settings, [key]: !settings[key] };
    saveSettings(newSettings);
    if (!newSettings.doseReminders && !newSettings.nudgeReminders) {
      Alert.alert('Notifications Disabled', 'You have disabled dose reminders. Re-enable anytime.');
    }
  };

  const handleSyringeChange = async (size: '0.5' | '1') => {
    setSyringeSize(size);
    await AsyncStorage.setItem('syringeSize', size);
  };

  const handleUnitsChange = async (unit: 'mcg' | 'mg') => {
    setUnits(unit);
    await AsyncStorage.setItem('units', unit);
  };

  const handleClearNotifications = () => {
    Alert.alert('Clear All Reminders', 'This will cancel all scheduled dose reminders.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear All',
        style: 'destructive',
        onPress: async () => {
          await cancelAllNotifications();
          setScheduledCount(0);
          Alert.alert('Done', 'All reminders cleared.');
        },
      },
    ]);
  };

  const handleRequestPermissions = async () => {
    const token = await registerForPushNotifications();
    if (token) {
      Alert.alert('Success', 'Notification permissions granted!');
    } else {
      Alert.alert('Error', 'Failed to get permissions. Enable in device settings.');
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert('Delete Account', 'This action cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/auth/login');
        },
      },
    ]);
  };

  const handlePasscodeToggle = () => {
    setPasscodeError('');
    if (passcodeEnabled) {
      // Disabling: verify current passcode first
      setPasscodeMode('verify');
      setShowPasscodeModal(true);
    } else {
      // Enabling: setup new passcode
      setPasscodeMode('setup');
      setShowPasscodeModal(true);
    }
  };

  const handlePasscodeComplete = async (pin: string) => {
    setPasscodeError('');

    if (passcodeMode === 'setup') {
      setTempPin(pin);
      setPasscodeMode('confirm');
    } else if (passcodeMode === 'confirm') {
      if (pin === tempPin) {
        await enablePasscode(pin);
        setShowPasscodeModal(false);
        setTempPin('');
        Alert.alert('Passcode Enabled', 'Your app is now protected with a 4-digit passcode.');
      } else {
        setPasscodeError('Passcodes do not match. Try again.');
        setPasscodeMode('setup');
        setTempPin('');
      }
    } else if (passcodeMode === 'verify') {
      const valid = await verifyPasscode(pin);
      if (valid) {
        await disablePasscode();
        setShowPasscodeModal(false);
        Alert.alert('Passcode Disabled', 'Passcode lock has been removed.');
      } else {
        setPasscodeError('Incorrect passcode');
      }
    }
  };

  const currentPreset = THEME_PRESETS.find(p => p.id === activePresetId) || THEME_PRESETS[0];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: t.colors.background }]} edges={['top']}>
      <Animated.View style={[styles.animatedContainer, { opacity: fadeAnim }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
            <Ionicons name="chevron-back" size={24} color={t.colors.text} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={[styles.headerTitle, { color: t.colors.text }]}>Settings</Text>
            <Text style={[styles.headerSubtitle, { color: t.colors.textMuted }]}>Customize your experience</Text>
          </View>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView 
          style={styles.scroll} 
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* NOTIFICATIONS SECTION */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIcon}>
                <Ionicons name="notifications" size={14} color={t.colors.accent} />
              </View>
              <Text style={[styles.sectionTitle, { color: t.colors.textSecondary }]}>NOTIFICATIONS</Text>
            </View>
            
            <View style={[styles.glassCard, { backgroundColor: t.colors.glass, borderColor: t.colors.glassBorder }]}>
              <SettingRow
                icon="alarm"
                iconColor={t.colors.accent}
                label="Dose Reminders"
                description="Get notified at scheduled times"
                value={settings.doseReminders}
                onToggle={() => toggleSetting('doseReminders')}
                accent={t.colors.accent}
                textColor={t.colors.text}
                textMutedColor={t.colors.textMuted}
                glassColor={t.colors.glass}
                dividerColor={t.colors.divider}
              />
              <SettingRow
                icon="time"
                iconColor={t.colors.warning}
                label="Smart Nudges"
                description="Reminder 30 min after missed dose"
                value={settings.nudgeReminders}
                onToggle={() => toggleSetting('nudgeReminders')}
                accent={t.colors.accent}
                textColor={t.colors.text}
                textMutedColor={t.colors.textMuted}
                glassColor={t.colors.glass}
                dividerColor={t.colors.divider}
              />
              <SettingRow
                icon="heart"
                iconColor={t.colors.error}
                label="Motivation Alerts"
                description="When friends send encouragement"
                value={settings.motivationAlerts}
                onToggle={() => toggleSetting('motivationAlerts')}
                accent={t.colors.accent}
                textColor={t.colors.text}
                textMutedColor={t.colors.textMuted}
                glassColor={t.colors.glass}
                dividerColor={t.colors.divider}
              />
              <SettingRow
                icon="people"
                iconColor={t.colors.success}
                label="Social Updates"
                description="Friend requests & activity"
                value={settings.socialNotifications}
                onToggle={() => toggleSetting('socialNotifications')}
                isLast
                accent={t.colors.accent}
                textColor={t.colors.text}
                textMutedColor={t.colors.textMuted}
                glassColor={t.colors.glass}
                dividerColor={t.colors.divider}
              />
            </View>

            {Platform.OS !== 'web' && (
              <View style={[styles.glassCard, { marginTop: 10 }]}>
                <ActionRow
                  icon="key"
                  iconColor={t.colors.accent}
                  label="Request Permissions"
                  onPress={handleRequestPermissions}
                  textColor={t.colors.text}
                  textMutedColor={t.colors.textMuted}
                  dividerColor={t.colors.divider}
                  errorColor={t.colors.error}
                />
                <ActionRow
                  icon="trash"
                  iconColor={t.colors.error}
                  label="Clear All Reminders"
                  badge={scheduledCount > 0 ? String(scheduledCount) : undefined}
                  onPress={handleClearNotifications}
                  isLast
                  textColor={t.colors.text}
                  textMutedColor={t.colors.textMuted}
                  dividerColor={t.colors.divider}
                  errorColor={t.colors.error}
                />
              </View>
            )}
          </View>

          {/* SECURITY SECTION */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIcon}>
                <Ionicons name="shield-checkmark" size={14} color="#FF9800" />
              </View>
              <Text style={[styles.sectionTitle, { color: t.colors.textSecondary }]}>SECURITY</Text>
            </View>

            <View style={[styles.glassCard, { backgroundColor: t.colors.glass, borderColor: t.colors.glassBorder }]}>
              <SettingRow
                icon="lock-closed"
                iconColor="#FF9800"
                label="Passcode Lock"
                description="Require a 4-digit PIN to open the app"
                value={passcodeEnabled}
                onToggle={handlePasscodeToggle}
                isLast
                accent={t.colors.accent}
                textColor={t.colors.text}
                textMutedColor={t.colors.textMuted}
                glassColor={t.colors.glass}
                dividerColor={t.colors.divider}
              />
            </View>
          </View>

          {/* SUBSCRIPTION SECTION */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIcon}>
                <Ionicons name="diamond" size={14} color="#9C27B0" />
              </View>
              <Text style={[styles.sectionTitle, { color: t.colors.textSecondary }]}>SUBSCRIPTION</Text>
            </View>

            <View style={[styles.glassCard, { backgroundColor: t.colors.glass, borderColor: t.colors.glassBorder }]}>
              <TouchableOpacity
                style={styles.settingRow}
                onPress={subStatus === 'active' ? undefined : purchaseSubscription}
                activeOpacity={subStatus === 'active' ? 1 : 0.7}
                data-testid="manage-subscription"
              >
                <View style={styles.settingIconBox}>
                  <Ionicons name={subStatus === 'active' ? 'checkmark-circle' : 'diamond'} size={18} color="#9C27B0" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.settingLabel, { color: t.colors.text }]}>PepTrack Pro</Text>
                  <Text style={[styles.settingDescription, { color: t.colors.textSecondary }]}>
                    {subStatus === 'active' ? 'Active subscription' : '3.99/mo — Unlock all features'}
                  </Text>
                </View>
                {subStatus !== 'active' && <Ionicons name="chevron-forward" size={16} color={t.colors.textMuted} />}
              </TouchableOpacity>
              {subStatus !== 'active' && (
                <TouchableOpacity style={[styles.settingRow, styles.settingRowLast]} onPress={restorePurchase} data-testid="restore-purchase">
                  <View style={styles.settingIconBox}>
                    <Ionicons name="refresh" size={18} color={t.colors.info} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.settingLabel, { color: t.colors.text }]}>Restore Purchase</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={t.colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* GENERAL SECTION */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIcon}>
                <Ionicons name="information-circle" size={14} color={t.colors.info} />
              </View>
              <Text style={[styles.sectionTitle, { color: t.colors.textSecondary }]}>GENERAL</Text>
            </View>

            <View style={[styles.glassCard, { backgroundColor: t.colors.glass, borderColor: t.colors.glassBorder }]}>
              <TouchableOpacity
                style={[styles.settingRow, styles.settingRowLast]}
                onPress={async () => {
                  await AsyncStorage.removeItem('peptrack_onboarding_complete');
                  router.push('/onboarding');
                }}
                activeOpacity={0.7}
                data-testid="replay-guide"
              >
                <View style={styles.settingIconBox}>
                  <Ionicons name="play-circle" size={18} color={t.colors.info} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.settingLabel, { color: t.colors.text }]}>Replay Intro Guide</Text>
                  <Text style={[styles.settingDescription, { color: t.colors.textSecondary }]}>View the welcome walkthrough again</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={t.colors.textMuted} />
              </TouchableOpacity>
            </View>
          </View>

          {/* WIDGET & REMINDERS SECTION */}
          {Platform.OS === 'ios' && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionIcon}>
                  <Ionicons name="apps" size={14} color={t.colors.accent} />
                </View>
                <Text style={[styles.sectionTitle, { color: t.colors.textSecondary }]}>WIDGET & TIMER</Text>
              </View>
              
              <View style={[styles.glassCard, { backgroundColor: t.colors.glass, borderColor: t.colors.glassBorder }]}>
                <ActionRow
                  icon="timer"
                  iconColor={t.colors.accent}
                  label="Widget Reminders"
                  onPress={() => router.push('/widget-reminders' as any)}
                  textColor={t.colors.text}
                  textMutedColor={t.colors.textMuted}
                  dividerColor={t.colors.divider}
                  errorColor={t.colors.error}
                />
                <View style={styles.widgetPromo}>
                  <Ionicons name="sparkles" size={16} color={t.colors.accent} />
                  <Text style={styles.widgetPromoText}>
                    Add live countdown widgets to your Home Screen and Lock Screen
                  </Text>
                </View>
              </View>
            </View>
          )}

          {/* TRACKING SECTION */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIcon}>
                <Ionicons name="locate" size={14} color="#4CAF50" />
              </View>
              <Text style={[styles.sectionTitle, { color: t.colors.textSecondary }]}>TRACKING</Text>
            </View>
            
            <View style={[styles.glassCard, { backgroundColor: t.colors.glass, borderColor: t.colors.glassBorder }]}>
              <ActionRow
                icon="body"
                iconColor="#4CAF50"
                label="Injection Sites"
                onPress={() => router.push('/injection-sites' as any)}
                textColor={t.colors.text}
                textMutedColor={t.colors.textMuted}
                dividerColor={t.colors.divider}
                errorColor={t.colors.error}
              />
              <ActionRow
                icon="warning"
                iconColor="#FF9800"
                label="Side Effects Logger"
                onPress={() => router.push('/side-effects' as any)}
                textColor={t.colors.text}
                textMutedColor={t.colors.textMuted}
                dividerColor={t.colors.divider}
                errorColor={t.colors.error}
              />
              <ActionRow
                icon="flask"
                iconColor="#9C27B0"
                label="Blood Work Tracker"
                onPress={() => router.push('/bloodwork' as any)}
                textColor={t.colors.text}
                textMutedColor={t.colors.textMuted}
                dividerColor={t.colors.divider}
                errorColor={t.colors.error}
              />
              <ActionRow
                icon="images"
                iconColor={t.colors.accent}
                label="Progress Photos"
                onPress={() => router.push('/progress-photos' as any)}
                isLast
                textColor={t.colors.text}
                textMutedColor={t.colors.textMuted}
                dividerColor={t.colors.divider}
                errorColor={t.colors.error}
              />
            </View>
          </View>

          {/* HEALTH & FITNESS SECTION */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIcon}>
                <Ionicons name="heart" size={14} color={t.colors.error} />
              </View>
              <Text style={[styles.sectionTitle, { color: t.colors.textSecondary }]}>HEALTH & FITNESS</Text>
            </View>
            
            <View style={[styles.glassCard, { backgroundColor: t.colors.glass, borderColor: t.colors.glassBorder }]}>
              <ActionRow
                icon={Platform.OS === 'ios' ? 'heart' : 'fitness'}
                iconColor={t.colors.error}
                label={Platform.OS === 'ios' ? 'Apple Health' : 'Health Connect'}
                onPress={() => router.push('/health-integration' as any)}
                textColor={t.colors.text}
                textMutedColor={t.colors.textMuted}
                dividerColor={t.colors.divider}
                errorColor={t.colors.error}
              />
              <ActionRow
                icon="calendar"
                iconColor={t.colors.accent}
                label="Weekly Progress Summary"
                onPress={() => router.push('/health-integration' as any)}
                isLast
                textColor={t.colors.text}
                textMutedColor={t.colors.textMuted}
                dividerColor={t.colors.divider}
                errorColor={t.colors.error}
              />
            </View>
          </View>

          {/* APPEARANCE SECTION */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIcon}>
                <Ionicons name="color-palette" size={14} color={currentPreset.accent} />
              </View>
              <Text style={[styles.sectionTitle, { color: t.colors.textSecondary }]}>APPEARANCE</Text>
            </View>

            <View style={[styles.glassCard, { backgroundColor: t.colors.glass, borderColor: t.colors.glassBorder }]}>
              <Text style={[styles.inlineLabel, { color: t.colors.textSecondary }]}>Theme</Text>
              <View style={styles.modeRow}>
                {([
                  { id: 'dark' as const, icon: 'moon', label: 'Dark' },
                  { id: 'light' as const, icon: 'sunny', label: 'Light' },
                ] as const).map((opt) => {
                  const active = themeMode === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      style={[styles.modeOption, active && { backgroundColor: t.colors.accent, borderColor: t.colors.accent }]}
                      onPress={() => setThemeMode(opt.id)}
                      activeOpacity={0.7}
                      data-testid={`theme-mode-${opt.id}`}
                    >
                      <Ionicons name={opt.icon as any} size={18} color={active ? '#000' : t.colors.textMuted} />
                      <Text style={[styles.modeLabel, active && { color: '#000', fontWeight: '700' }]}>{opt.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={{ height: 1, backgroundColor: t.colors.divider, marginVertical: 16 }} />

              <Text style={[styles.inlineLabel, { color: t.colors.textSecondary }]}>Accent Color</Text>
              <View style={styles.colorGrid}>
                {THEME_PRESETS.map((preset) => {
                  const isActive = activePresetId === preset.id;
                  return (
                    <TouchableOpacity
                      key={preset.id}
                      style={styles.colorOption}
                      onPress={() => setPreset(preset.id)}
                      activeOpacity={0.7}
                      data-testid={`theme-preset-${preset.id}`}
                    >
                      <View style={[
                        styles.colorSwatch,
                        { backgroundColor: preset.accent },
                        isActive && styles.colorSwatchActive,
                      ]}>
                        {isActive && (
                          <Ionicons name="checkmark" size={16} color="#000" />
                        )}
                      </View>
                      <Text style={[
                        styles.colorLabel,
                        isActive && { color: preset.accent, fontWeight: '600' }
                      ]}>{preset.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>

          {/* CALCULATOR PREFERENCES */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIcon}>
                <Ionicons name="calculator" size={14} color={t.colors.accent} />
              </View>
              <Text style={[styles.sectionTitle, { color: t.colors.textSecondary }]}>CALCULATOR</Text>
            </View>

            <View style={[styles.glassCard, { backgroundColor: t.colors.glass, borderColor: t.colors.glassBorder }]}>
              <View style={styles.prefRow}>
                <View style={styles.prefInfo}>
                  <Text style={styles.prefLabel}>Default Syringe</Text>
                  <Text style={styles.prefDesc}>Size used in calculations</Text>
                </View>
                <View style={styles.segmentedControl}>
                  <TouchableOpacity
                    style={[styles.segment, syringeSize === '0.5' && styles.segmentActive]}
                    onPress={() => handleSyringeChange('0.5')}
                  >
                    <Text style={[styles.segmentText, syringeSize === '0.5' && styles.segmentTextActive]}>0.5mL</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.segment, syringeSize === '1' && styles.segmentActive]}
                    onPress={() => handleSyringeChange('1')}
                  >
                    <Text style={[styles.segmentText, syringeSize === '1' && styles.segmentTextActive]}>1mL</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={[styles.prefRow, styles.prefRowLast]}>
                <View style={styles.prefInfo}>
                  <Text style={styles.prefLabel}>Unit Preference</Text>
                  <Text style={styles.prefDesc}>Display unit for doses</Text>
                </View>
                <View style={styles.segmentedControl}>
                  <TouchableOpacity
                    style={[styles.segment, units === 'mcg' && styles.segmentActive]}
                    onPress={() => handleUnitsChange('mcg')}
                  >
                    <Text style={[styles.segmentText, units === 'mcg' && styles.segmentTextActive]}>mcg</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.segment, units === 'mg' && styles.segmentActive]}
                    onPress={() => handleUnitsChange('mg')}
                  >
                    <Text style={[styles.segmentText, units === 'mg' && styles.segmentTextActive]}>mg</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>

          {/* ACCOUNT SECTION */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIcon}>
                <Ionicons name="person" size={14} color={t.colors.textSecondary} />
              </View>
              <Text style={[styles.sectionTitle, { color: t.colors.textSecondary }]}>ACCOUNT</Text>
            </View>

            <View style={[styles.glassCard, { backgroundColor: t.colors.glass, borderColor: t.colors.glassBorder }]}>
              <View style={styles.accountInfo}>
                <View style={[styles.accountAvatar, { backgroundColor: t.colors.accent + '20' }]}>
                  <Text style={[styles.accountAvatarText, { color: t.colors.accent }]}>
                    {user?.email?.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.accountDetails}>
                  <Text style={styles.accountEmail}>{user?.email}</Text>
                  <Text style={styles.accountMeta}>Signed in with email</Text>
                </View>
              </View>
            </View>

            <View style={[styles.glassCard, { marginTop: 10 }]}>
              <ActionRow
                icon="warning"
                iconColor={t.colors.error}
                label="Delete Account"
                onPress={handleDeleteAccount}
                isLast
                destructive
                textColor={t.colors.text}
                textMutedColor={t.colors.textMuted}
                dividerColor={t.colors.divider}
                errorColor={t.colors.error}
              />
            </View>
          </View>

          {/* App Info Footer */}
          <View style={styles.footer}>
            <View style={styles.footerLogo}>
              <Ionicons name="flask" size={20} color={t.colors.accent} />
            </View>
            <Text style={styles.footerAppName}>PepTrack</Text>
            <Text style={styles.footerVersion}>Version 1.0.0</Text>
            <Text style={styles.footerTagline}>Peptide Tracking & Accountability</Text>
          </View>
        </ScrollView>
      </Animated.View>

      {/* Passcode Setup/Verify Modal */}
      <Modal
        visible={showPasscodeModal}
        animationType="slide"
        presentationStyle="fullScreen"
      >
        <PasscodePad
          mode={passcodeMode}
          onComplete={handlePasscodeComplete}
          onCancel={() => {
            setShowPasscodeModal(false);
            setTempPin('');
            setPasscodeError('');
          }}
          error={passcodeError}
        />
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  animatedContainer: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  
  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.glass,
    borderRadius: 14,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  headerSubtitle: {
    color: theme.colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },

  // Sections
  section: {
    marginTop: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  sectionIcon: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  sectionTitle: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
  },

  // Glass Card
  glassCard: {
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 14,
    overflow: 'hidden',
  },

  // Setting Rows
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  settingRowLast: {
    borderBottomWidth: 0,
  },
  settingIconBox: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  settingContent: {
    flex: 1,
  },
  settingLabel: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: '500',
  },
  settingDesc: {
    color: theme.colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  badgeContainer: {
    backgroundColor: theme.colors.error,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 14,
    marginRight: 8,
  },
  badgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
  },

  // Color Grid
  inlineLabel: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
    padding: 14,
    paddingBottom: 8,
  },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 10,
    paddingTop: 0,
    gap: 8,
  },
  colorOption: {
    alignItems: 'center',
    width: 70,
    paddingVertical: 8,
  },
  colorSwatch: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  colorSwatchActive: {
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  colorLabel: {
    color: theme.colors.textMuted,
    fontSize: 9,
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
  },
  modeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 12,
  },
  modeLabel: {
    color: theme.colors.textMuted,
    fontSize: 14,
    fontWeight: '500',
  },
  settingDescription: {
    color: theme.colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },

  // Preference Rows
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  prefRowLast: {
    borderBottomWidth: 0,
  },
  prefInfo: {
    flex: 1,
  },
  prefLabel: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: '500',
  },
  prefDesc: {
    color: theme.colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },

  // Segmented Control
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: theme.colors.glassMedium,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 14,
    padding: 3,
  },
  segment: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 14,
  },
  segmentActive: {
    backgroundColor: theme.colors.accent,
  },
  segmentText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  segmentTextActive: {
    color: '#000',
  },

  // Account Info
  accountInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 14,
  },
  accountAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountAvatarText: {
    fontSize: 20,
    fontWeight: '700',
  },
  accountDetails: {
    flex: 1,
  },
  accountEmail: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  accountMeta: {
    color: theme.colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },

  // Footer
  footer: {
    alignItems: 'center',
    marginTop: 48,
    paddingBottom: 20,
  },
  footerLogo: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 14,
    marginBottom: 12,
  },
  footerAppName: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 1,
  },
  footerVersion: {
    color: theme.colors.textMuted,
    fontSize: 11,
    marginTop: 4,
  },
  footerTagline: {
    color: theme.colors.textDim,
    fontSize: 10,
    marginTop: 8,
    letterSpacing: 0.5,
  },
  
  // Widget Promo
  widgetPromo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    backgroundColor: theme.colors.accentGlow,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  widgetPromoText: {
    flex: 1,
    color: theme.colors.accent,
    fontSize: 12,
    lineHeight: 18,
  },
});
