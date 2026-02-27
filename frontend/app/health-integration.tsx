import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../src/utils/theme';
import {
  isHealthAvailable,
  initializeHealth,
  checkHealthAuthorization,
  getTodayHealthData,
  openHealthSettings,
  HealthData,
} from '../src/services/healthService';
import {
  isWeeklySummaryEnabled,
  getWeeklySummarySettings,
  scheduleWeeklySummary,
  cancelWeeklySummary,
  sendTestWeeklySummary,
} from '../src/services/weeklySummaryService';

const WEEKDAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

export default function HealthIntegrationScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  
  // Health state
  const [healthAvailable, setHealthAvailable] = useState(false);
  const [healthAuthorized, setHealthAuthorized] = useState<'authorized' | 'denied' | 'notDetermined'>('notDetermined');
  const [healthData, setHealthData] = useState<HealthData | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  
  // Weekly summary state
  const [summaryEnabled, setSummaryEnabled] = useState(false);
  const [summaryDay, setSummaryDay] = useState(1);
  const [summaryHour, setSummaryHour] = useState(9);
  const [showDayPicker, setShowDayPicker] = useState(false);
  const [showHourPicker, setShowHourPicker] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      // Check health availability
      const available = isHealthAvailable();
      setHealthAvailable(available);
      
      if (available) {
        const authStatus = await checkHealthAuthorization();
        setHealthAuthorized(authStatus);
        
        if (authStatus === 'authorized') {
          const data = await getTodayHealthData();
          setHealthData(data);
        }
      }
      
      // Load weekly summary settings
      const summarySettings = await getWeeklySummarySettings();
      setSummaryEnabled(summarySettings.enabled);
      setSummaryDay(summarySettings.weekday);
      setSummaryHour(summarySettings.hour);
    } catch (error) {
      console.error('Error loading settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleConnectHealth = async () => {
    setHealthLoading(true);
    try {
      const success = await initializeHealth();
      if (success) {
        setHealthAuthorized('authorized');
        const data = await getTodayHealthData();
        setHealthData(data);
        Alert.alert('Connected', 'Health data connected successfully!');
      } else {
        Alert.alert('Error', 'Failed to connect health data. Please try again.');
      }
    } catch (error) {
      console.error('Health connect error:', error);
      Alert.alert('Error', 'Failed to connect health data.');
    } finally {
      setHealthLoading(false);
    }
  };

  const handleDisconnectHealth = () => {
    Alert.alert(
      'Disconnect Health',
      'This will stop syncing health data. You can reconnect anytime.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disconnect',
          style: 'destructive',
          onPress: () => {
            setHealthAuthorized('notDetermined');
            setHealthData(null);
            if (Platform.OS === 'android') {
              openHealthSettings();
            }
          },
        },
      ]
    );
  };

  const handleToggleSummary = async (value: boolean) => {
    setSummaryEnabled(value);
    if (value) {
      await scheduleWeeklySummary(summaryDay, summaryHour);
      Alert.alert('Weekly Summary Enabled', `You'll receive a summary every ${WEEKDAYS[summaryDay]} at ${formatHour(summaryHour)}.`);
    } else {
      await cancelWeeklySummary();
    }
  };

  const handleDayChange = async (day: number) => {
    setSummaryDay(day);
    setShowDayPicker(false);
    if (summaryEnabled) {
      await scheduleWeeklySummary(day, summaryHour);
    }
  };

  const handleHourChange = async (hour: number) => {
    setSummaryHour(hour);
    setShowHourPicker(false);
    if (summaryEnabled) {
      await scheduleWeeklySummary(summaryDay, hour);
    }
  };

  const handleTestSummary = async () => {
    await sendTestWeeklySummary();
    Alert.alert('Test Sent', 'A test summary notification has been sent. Check your notifications!');
  };

  const formatHour = (hour: number) => {
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const h12 = hour % 12 || 12;
    return `${h12}:00 ${ampm}`;
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Health & Notifications</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {/* Apple Health / Google Fit Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons 
              name={Platform.OS === 'ios' ? 'heart' : 'fitness'} 
              size={20} 
              color={theme.colors.error} 
            />
            <Text style={styles.sectionTitle}>
              {Platform.OS === 'ios' ? 'Apple Health' : 'Google Health Connect'}
            </Text>
          </View>
          
          <View style={styles.card}>
            <Text style={styles.cardDescription}>
              Connect to {Platform.OS === 'ios' ? 'Apple Health' : 'Health Connect'} to track your daily activity alongside your peptide protocol.
            </Text>

            {Platform.OS === 'web' ? (
              <View style={styles.webNotice}>
                <Ionicons name="information-circle" size={18} color={theme.colors.warning} />
                <Text style={styles.webNoticeText}>
                  Health integration is only available on iOS and Android devices.
                </Text>
              </View>
            ) : !healthAvailable ? (
              <View style={styles.webNotice}>
                <Ionicons name="alert-circle" size={18} color={theme.colors.error} />
                <Text style={styles.webNoticeText}>
                  Health integration is not available on this device. 
                  {Platform.OS === 'android' && ' Please install Health Connect from the Play Store.'}
                </Text>
              </View>
            ) : healthAuthorized === 'authorized' ? (
              <>
                {/* Connected Status */}
                <View style={styles.connectedBadge}>
                  <Ionicons name="checkmark-circle" size={16} color={theme.colors.success} />
                  <Text style={styles.connectedText}>Connected</Text>
                </View>

                {/* Health Stats */}
                {healthData && (
                  <View style={styles.healthStats}>
                    <View style={styles.healthStat}>
                      <Ionicons name="footsteps" size={20} color={theme.colors.accent} />
                      <Text style={styles.healthStatValue}>{healthData.steps.toLocaleString()}</Text>
                      <Text style={styles.healthStatLabel}>Steps</Text>
                    </View>
                    <View style={styles.healthStat}>
                      <Ionicons name="walk" size={20} color={theme.colors.accent} />
                      <Text style={styles.healthStatValue}>
                        {(healthData.distance / 1000).toFixed(1)} km
                      </Text>
                      <Text style={styles.healthStatLabel}>Distance</Text>
                    </View>
                    <View style={styles.healthStat}>
                      <Ionicons name="flame" size={20} color={theme.colors.warning} />
                      <Text style={styles.healthStatValue}>
                        {Math.round(healthData.activeEnergy)}
                      </Text>
                      <Text style={styles.healthStatLabel}>Calories</Text>
                    </View>
                  </View>
                )}

                <TouchableOpacity style={styles.disconnectBtn} onPress={handleDisconnectHealth}>
                  <Text style={styles.disconnectBtnText}>Disconnect</Text>
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity
                style={[styles.connectBtn, healthLoading && styles.connectBtnDisabled]}
                onPress={handleConnectHealth}
                disabled={healthLoading}
              >
                {healthLoading ? (
                  <ActivityIndicator size="small" color={theme.colors.background} />
                ) : (
                  <>
                    <Ionicons name="link" size={18} color={theme.colors.background} />
                    <Text style={styles.connectBtnText}>Connect</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Weekly Summary Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="calendar" size={20} color={theme.colors.accent} />
            <Text style={styles.sectionTitle}>Weekly Progress Summary</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardDescription}>
              Get a weekly notification with your dose tracking stats, streak, and progress insights.
            </Text>

            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>Enable Weekly Summary</Text>
              <Switch
                value={summaryEnabled}
                onValueChange={handleToggleSummary}
                trackColor={{ false: theme.colors.border, true: theme.colors.accent }}
                thumbColor={theme.colors.text}
              />
            </View>

            {summaryEnabled && (
              <>
                <View style={styles.divider} />
                
                {/* Day Picker */}
                <TouchableOpacity
                  style={styles.pickerRow}
                  onPress={() => setShowDayPicker(!showDayPicker)}
                >
                  <Text style={styles.pickerLabel}>Day</Text>
                  <View style={styles.pickerValue}>
                    <Text style={styles.pickerValueText}>{WEEKDAYS[summaryDay]}</Text>
                    <Ionicons name="chevron-down" size={16} color={theme.colors.textSecondary} />
                  </View>
                </TouchableOpacity>

                {showDayPicker && (
                  <View style={styles.optionsList}>
                    {[1, 2, 3, 4, 5, 6, 7].map((day) => (
                      <TouchableOpacity
                        key={day}
                        style={[styles.optionItem, day === summaryDay && styles.optionItemActive]}
                        onPress={() => handleDayChange(day)}
                      >
                        <Text style={[styles.optionText, day === summaryDay && styles.optionTextActive]}>
                          {WEEKDAYS[day]}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {/* Hour Picker */}
                <TouchableOpacity
                  style={styles.pickerRow}
                  onPress={() => setShowHourPicker(!showHourPicker)}
                >
                  <Text style={styles.pickerLabel}>Time</Text>
                  <View style={styles.pickerValue}>
                    <Text style={styles.pickerValueText}>{formatHour(summaryHour)}</Text>
                    <Ionicons name="chevron-down" size={16} color={theme.colors.textSecondary} />
                  </View>
                </TouchableOpacity>

                {showHourPicker && (
                  <ScrollView style={styles.optionsListScroll} nestedScrollEnabled>
                    {HOURS.map((hour) => (
                      <TouchableOpacity
                        key={hour}
                        style={[styles.optionItem, hour === summaryHour && styles.optionItemActive]}
                        onPress={() => handleHourChange(hour)}
                      >
                        <Text style={[styles.optionText, hour === summaryHour && styles.optionTextActive]}>
                          {formatHour(hour)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                )}

                <View style={styles.divider} />

                {/* Test Button */}
                <TouchableOpacity style={styles.testBtn} onPress={handleTestSummary}>
                  <Ionicons name="notifications" size={16} color={theme.colors.accent} />
                  <Text style={styles.testBtnText}>Send Test Notification</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>

        {/* Info Card */}
        <View style={styles.infoCard}>
          <Ionicons name="information-circle" size={18} color={theme.colors.textSecondary} />
          <Text style={styles.infoText}>
            Health data and notifications require a development build. They won't work in Expo Go or web preview.
          </Text>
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
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: 'bold',
  },
  headerSpacer: {
    width: 32,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  card: {
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 4,
    padding: 16,
  },
  cardDescription: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 16,
  },
  webNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(255,193,7,0.08)',
    padding: 12,
    borderRadius: 4,
  },
  webNoticeText: {
    flex: 1,
    color: theme.colors.warning,
    fontSize: 12,
    lineHeight: 18,
  },
  connectedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(0,230,118,0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
    marginBottom: 16,
  },
  connectedText: {
    color: theme.colors.success,
    fontSize: 12,
    fontWeight: '600',
  },
  healthStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
    backgroundColor: 'rgba(0,0,0,0.2)',
    padding: 16,
    borderRadius: 4,
  },
  healthStat: {
    alignItems: 'center',
    gap: 4,
  },
  healthStatValue: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: 'bold',
  },
  healthStatLabel: {
    color: theme.colors.textSecondary,
    fontSize: 11,
  },
  connectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.colors.accent,
    paddingVertical: 12,
    borderRadius: 4,
  },
  connectBtnDisabled: {
    opacity: 0.6,
  },
  connectBtnText: {
    color: theme.colors.background,
    fontSize: 14,
    fontWeight: '600',
  },
  disconnectBtn: {
    alignItems: 'center',
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: theme.colors.error,
    borderRadius: 4,
  },
  disconnectBtnText: {
    color: theme.colors.error,
    fontSize: 14,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingLabel: {
    color: theme.colors.text,
    fontSize: 14,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.divider,
    marginVertical: 16,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  pickerLabel: {
    color: theme.colors.textSecondary,
    fontSize: 13,
  },
  pickerValue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pickerValueText: {
    color: theme.colors.text,
    fontSize: 14,
  },
  optionsList: {
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 4,
    marginTop: 8,
    marginBottom: 12,
    overflow: 'hidden',
  },
  optionsListScroll: {
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 4,
    marginTop: 8,
    marginBottom: 12,
    maxHeight: 200,
  },
  optionItem: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  optionItemActive: {
    backgroundColor: theme.colors.accentGlow,
  },
  optionText: {
    color: theme.colors.textSecondary,
    fontSize: 13,
  },
  optionTextActive: {
    color: theme.colors.accent,
    fontWeight: '600',
  },
  testBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: theme.colors.accent,
    borderRadius: 4,
  },
  testBtnText: {
    color: theme.colors.accent,
    fontSize: 13,
    fontWeight: '500',
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: theme.colors.glass,
    padding: 14,
    borderRadius: 4,
  },
  infoText: {
    flex: 1,
    color: theme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
});
