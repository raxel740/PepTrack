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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { theme, useTheme } from '../src/utils/theme';
import { useAuthStore } from '../src/store/authStore';
import { useThemeStore, THEME_PRESETS } from '../src/store/themeStore';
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

export default function SettingsScreen() {
  const router = useRouter();
  const t = useTheme();
  const { user, updateProfile, logout } = useAuthStore();
  const { activePresetId, setPreset } = useThemeStore();
  const [settings, setSettings] = useState<NotificationSettings>({
    doseReminders: true,
    nudgeReminders: true,
    motivationAlerts: true,
    socialNotifications: true,
  });
  const [syringeSize, setSyringeSize] = useState<'0.5' | '1'>('0.5');
  const [units, setUnits] = useState<'mcg' | 'mg'>('mcg');
  const [scheduledCount, setScheduledCount] = useState(0);

  useEffect(() => {
    loadSettings();
    loadScheduledNotifications();
  }, []);

  const loadSettings = async () => {
    try {
      const stored = await AsyncStorage.getItem('notificationSettings');
      if (stored) {
        setSettings(JSON.parse(stored));
      }
      const storedSyringe = await AsyncStorage.getItem('syringeSize');
      if (storedSyringe) {
        setSyringeSize(storedSyringe as '0.5' | '1');
      }
      const storedUnits = await AsyncStorage.getItem('units');
      if (storedUnits) {
        setUnits(storedUnits as 'mcg' | 'mg');
      }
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
      Alert.alert(
        'Notifications Disabled',
        'You have disabled dose reminders. You can re-enable them anytime.'
      );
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
    Alert.alert(
      'Clear All Reminders',
      'This will cancel all scheduled dose reminders. You will need to recreate your protocols to reschedule them.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            await cancelAllNotifications();
            setScheduledCount(0);
            Alert.alert('Done', 'All reminders have been cleared.');
          },
        },
      ]
    );
  };

  const handleRequestPermissions = async () => {
    const token = await registerForPushNotifications();
    if (token) {
      Alert.alert('Success', 'Notification permissions granted!');
    } else {
      Alert.alert('Error', 'Failed to get notification permissions. Please enable in device settings.');
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'Are you sure you want to delete your account? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            // For now just logout - real deletion would need backend API
            await logout();
            router.replace('/auth/login');
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Settings</Text>
          <View style={{ width: 24 }} />
        </View>

        {/* Notification Settings */}
        <Text style={styles.sectionTitle}>Notifications</Text>
        <View style={styles.card}>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="notifications" size={20} color={theme.colors.accent} />
              <Text style={styles.settingLabel}>Dose Reminders</Text>
            </View>
            <Switch
              value={settings.doseReminders}
              onValueChange={() => toggleSetting('doseReminders')}
              trackColor={{ false: theme.colors.border, true: theme.colors.accent }}
              thumbColor={theme.colors.text}
            />
          </View>

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="time" size={20} color={theme.colors.warning} />
              <Text style={styles.settingLabel}>Smart Nudges (+30 min)</Text>
            </View>
            <Switch
              value={settings.nudgeReminders}
              onValueChange={() => toggleSetting('nudgeReminders')}
              trackColor={{ false: theme.colors.border, true: theme.colors.accent }}
              thumbColor={theme.colors.text}
            />
          </View>

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="heart" size={20} color={theme.colors.error} />
              <Text style={styles.settingLabel}>Motivation Alerts</Text>
            </View>
            <Switch
              value={settings.motivationAlerts}
              onValueChange={() => toggleSetting('motivationAlerts')}
              trackColor={{ false: theme.colors.border, true: theme.colors.accent }}
              thumbColor={theme.colors.text}
            />
          </View>

          <View style={[styles.settingRow, styles.settingRowLast]}>
            <View style={styles.settingInfo}>
              <Ionicons name="people" size={20} color={theme.colors.accent} />
              <Text style={styles.settingLabel}>Social Notifications</Text>
            </View>
            <Switch
              value={settings.socialNotifications}
              onValueChange={() => toggleSetting('socialNotifications')}
              trackColor={{ false: theme.colors.border, true: theme.colors.accent }}
              thumbColor={theme.colors.text}
            />
          </View>
        </View>

        {Platform.OS !== 'web' && (
          <>
            <View style={styles.card}>
              <TouchableOpacity style={styles.actionRow} onPress={handleRequestPermissions}>
                <View style={styles.settingInfo}>
                  <Ionicons name="key" size={20} color={theme.colors.accent} />
                  <Text style={styles.settingLabel}>Request Permissions</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
              </TouchableOpacity>

              <TouchableOpacity style={[styles.actionRow, styles.settingRowLast]} onPress={handleClearNotifications}>
                <View style={styles.settingInfo}>
                  <Ionicons name="trash" size={20} color={theme.colors.error} />
                  <Text style={styles.settingLabel}>Clear All Reminders ({scheduledCount})</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>
          </>
        )}

        {/* Theme Color */}
        <Text style={styles.sectionTitle}>Theme Color</Text>
        <View style={styles.card}>
          <View style={styles.colorGrid}>
            {THEME_PRESETS.map((preset) => {
              const isActive = activePresetId === preset.id;
              return (
                <TouchableOpacity
                  key={preset.id}
                  style={styles.colorOption}
                  onPress={() => setPreset(preset.id)}
                  data-testid={`theme-preset-${preset.id}`}
                >
                  <View
                    style={[
                      styles.colorSwatch,
                      { backgroundColor: preset.accent },
                      isActive && styles.colorSwatchActive,
                    ]}
                  >
                    {isActive && (
                      <Ionicons name="checkmark" size={18} color="#000" />
                    )}
                  </View>
                  <Text style={[styles.colorLabel, isActive && { color: preset.accent, fontWeight: '600' }]}>
                    {preset.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Preferences */}
        <Text style={styles.sectionTitle}>Preferences</Text>
        <View style={styles.card}>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="medical" size={20} color={theme.colors.accent} />
              <Text style={styles.settingLabel}>Default Syringe Size</Text>
            </View>
            <View style={styles.optionButtons}>
              <TouchableOpacity
                style={[styles.optionButton, syringeSize === '0.5' && styles.optionButtonActive]}
                onPress={() => handleSyringeChange('0.5')}
              >
                <Text style={[styles.optionButtonText, syringeSize === '0.5' && styles.optionButtonTextActive]}>
                  0.5mL
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.optionButton, syringeSize === '1' && styles.optionButtonActive]}
                onPress={() => handleSyringeChange('1')}
              >
                <Text style={[styles.optionButtonText, syringeSize === '1' && styles.optionButtonTextActive]}>
                  1mL
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={[styles.settingRow, styles.settingRowLast]}>
            <View style={styles.settingInfo}>
              <Ionicons name="flask" size={20} color={theme.colors.accent} />
              <Text style={styles.settingLabel}>Unit Preference</Text>
            </View>
            <View style={styles.optionButtons}>
              <TouchableOpacity
                style={[styles.optionButton, units === 'mcg' && styles.optionButtonActive]}
                onPress={() => handleUnitsChange('mcg')}
              >
                <Text style={[styles.optionButtonText, units === 'mcg' && styles.optionButtonTextActive]}>
                  mcg
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.optionButton, units === 'mg' && styles.optionButtonActive]}
                onPress={() => handleUnitsChange('mg')}
              >
                <Text style={[styles.optionButtonText, units === 'mg' && styles.optionButtonTextActive]}>
                  mg
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Account */}
        <Text style={styles.sectionTitle}>Account</Text>
        <View style={styles.card}>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="mail" size={20} color={theme.colors.textSecondary} />
              <Text style={styles.settingLabel}>{user?.email}</Text>
            </View>
          </View>

          <TouchableOpacity style={[styles.actionRow, styles.settingRowLast]} onPress={handleDeleteAccount}>
            <View style={styles.settingInfo}>
              <Ionicons name="warning" size={20} color={theme.colors.error} />
              <Text style={[styles.settingLabel, { color: theme.colors.error }]}>Delete Account</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* App Info */}
        <View style={styles.appInfo}>
          <Text style={styles.appInfoText}>PepTrack v1.0.0</Text>
          <Text style={styles.appInfoSubtext}>Peptide Tracking & Accountability</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: theme.spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.lg,
  },
  headerTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: 'bold',
  },
  sectionTitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
    marginBottom: theme.spacing.sm,
    marginTop: theme.spacing.md,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  card: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  settingRowLast: {
    borderBottomWidth: 0,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  settingLabel: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
  },
  optionButtons: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  optionButton: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.borderRadius.sm,
  },
  optionButtonActive: {
    backgroundColor: theme.colors.accent,
  },
  optionButtonText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  optionButtonTextActive: {
    color: theme.colors.background,
    fontWeight: '600',
  },
  appInfo: {
    alignItems: 'center',
    marginTop: theme.spacing.xxl,
    paddingBottom: theme.spacing.xl,
  },
  appInfoText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  appInfoSubtext: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: theme.spacing.xs,
  },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: theme.spacing.md,
    gap: theme.spacing.md,
    justifyContent: 'flex-start',
  },
  colorOption: {
    alignItems: 'center',
    width: 68,
  },
  colorSwatch: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  colorSwatchActive: {
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  colorLabel: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    textAlign: 'center',
  },
});
