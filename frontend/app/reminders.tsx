import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
  RefreshControl,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { theme } from '../src/utils/theme';
import { protocolsAPI, dashboardAPI } from '../src/services/api';
import { Protocol, ScheduledDose } from '../src/types';
import {
  scheduleDoseReminder,
  scheduleNudgeReminder,
  cancelPeptideNotifications,
  getScheduledNotifications,
  cancelAllNotifications,
  registerForPushNotifications,
} from '../src/services/notifications';

interface ReminderItem {
  peptideName: string;
  doseMcg: number;
  reminderTime: string;
  scheduleType: string;
  protocolName: string;
  protocolId: string;
  peptideId: string;
  enabled: boolean;
}

export default function RemindersScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [scheduledCount, setScheduledCount] = useState(0);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [upcomingDoses, setUpcomingDoses] = useState<ScheduledDose[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      // Load protocols to get reminder settings
      const protocols = await protocolsAPI.getAll();
      const dashboard = await dashboardAPI.get();
      
      // Extract reminders from active protocols
      const remindersList: ReminderItem[] = [];
      for (const protocol of protocols) {
        if (protocol.is_active) {
          for (const peptide of protocol.peptides) {
            if (peptide.reminder_time) {
              // Check if reminder is enabled in local storage
              const key = `reminder_enabled_${protocol.id}_${peptide.peptide_id}`;
              const enabled = await AsyncStorage.getItem(key);
              
              remindersList.push({
                peptideName: peptide.peptide_name,
                doseMcg: peptide.dose_mcg,
                reminderTime: peptide.reminder_time,
                scheduleType: peptide.schedule_type,
                protocolName: protocol.name,
                protocolId: protocol.id,
                peptideId: peptide.peptide_id,
                enabled: enabled !== 'false', // Default to true
              });
            }
          }
        }
      }
      
      setReminders(remindersList);
      setUpcomingDoses(dashboard.scheduled_today.filter((d: ScheduledDose) => !d.is_logged));
      
      // Get scheduled notifications count
      if (Platform.OS !== 'web') {
        const scheduled = await getScheduledNotifications();
        setScheduledCount(scheduled.length);
      }
      
      // Load notification setting
      const notifSetting = await AsyncStorage.getItem('notificationsEnabled');
      setNotificationsEnabled(notifSetting !== 'false');
      
    } catch (error) {
      console.error('Failed to load reminders:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const toggleReminder = async (reminder: ReminderItem) => {
    const newEnabled = !reminder.enabled;
    const key = `reminder_enabled_${reminder.protocolId}_${reminder.peptideId}`;
    
    await AsyncStorage.setItem(key, newEnabled.toString());
    
    if (Platform.OS !== 'web') {
      if (newEnabled) {
        // Schedule the reminder
        await scheduleDoseReminder(
          reminder.peptideName,
          reminder.doseMcg,
          reminder.reminderTime,
          reminder.scheduleType
        );
        await scheduleNudgeReminder(
          reminder.peptideName,
          reminder.doseMcg,
          reminder.reminderTime
        );
      } else {
        // Cancel the reminder
        await cancelPeptideNotifications(reminder.peptideName);
      }
    }
    
    // Update local state
    setReminders(reminders.map(r => 
      r.peptideId === reminder.peptideId && r.protocolId === reminder.protocolId
        ? { ...r, enabled: newEnabled }
        : r
    ));
    
    // Update scheduled count
    if (Platform.OS !== 'web') {
      const scheduled = await getScheduledNotifications();
      setScheduledCount(scheduled.length);
    }
  };

  const toggleAllNotifications = async () => {
    const newEnabled = !notificationsEnabled;
    await AsyncStorage.setItem('notificationsEnabled', newEnabled.toString());
    setNotificationsEnabled(newEnabled);
    
    if (Platform.OS !== 'web') {
      if (!newEnabled) {
        await cancelAllNotifications();
        setScheduledCount(0);
      } else {
        // Re-schedule all enabled reminders
        for (const reminder of reminders) {
          if (reminder.enabled) {
            await scheduleDoseReminder(
              reminder.peptideName,
              reminder.doseMcg,
              reminder.reminderTime,
              reminder.scheduleType
            );
            await scheduleNudgeReminder(
              reminder.peptideName,
              reminder.doseMcg,
              reminder.reminderTime
            );
          }
        }
        const scheduled = await getScheduledNotifications();
        setScheduledCount(scheduled.length);
      }
    }
  };

  const requestPermissions = async () => {
    if (Platform.OS !== 'web') {
      const token = await registerForPushNotifications();
      if (token) {
        Alert.alert('Success', 'Notification permissions granted! You will now receive dose reminders.');
      } else {
        Alert.alert(
          'Permissions Required',
          'Please enable notifications in your device settings to receive dose reminders.',
          [{ text: 'OK' }]
        );
      }
    } else {
      Alert.alert('Info', 'Push notifications are not available on web. Please use the mobile app for reminders.');
    }
  };

  const getScheduleLabel = (type: string) => {
    switch (type) {
      case 'daily': return 'Daily';
      case 'eod': return 'Every Other Day';
      case '5on2off': return 'Mon-Fri';
      case 'weekly': return 'Weekly';
      default: return type;
    }
  };

  const formatTime = (time: string) => {
    const [hours, minutes] = time.split(':');
    const h = parseInt(hours);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${minutes} ${ampm}`;
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Dose Reminders</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.accent} />
        }
      >
        {/* Master Toggle */}
        <View style={styles.masterToggle}>
          <View style={styles.masterToggleInfo}>
            <Ionicons name="notifications" size={24} color={theme.colors.accent} />
            <View style={styles.masterToggleText}>
              <Text style={styles.masterToggleTitle}>Push Notifications</Text>
              <Text style={styles.masterToggleSubtitle}>
                {scheduledCount} reminder{scheduledCount !== 1 ? 's' : ''} scheduled
              </Text>
            </View>
          </View>
          <Switch
            value={notificationsEnabled}
            onValueChange={toggleAllNotifications}
            trackColor={{ false: theme.colors.border, true: theme.colors.accent }}
            thumbColor={theme.colors.text}
          />
        </View>

        {Platform.OS === 'web' && (
          <View style={styles.webNotice}>
            <Ionicons name="information-circle" size={20} color={theme.colors.warning} />
            <Text style={styles.webNoticeText}>
              Push notifications require the mobile app. Download PepTrack on iOS or Android for reminders.
            </Text>
          </View>
        )}

        {Platform.OS !== 'web' && (
          <TouchableOpacity style={styles.permissionButton} onPress={requestPermissions}>
            <Ionicons name="key" size={20} color={theme.colors.accent} />
            <Text style={styles.permissionButtonText}>Request Notification Permissions</Text>
          </TouchableOpacity>
        )}

        {/* Upcoming Doses */}
        {upcomingDoses.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Remaining Today</Text>
            <View style={styles.upcomingCard}>
              {upcomingDoses.map((dose, index) => (
                <View key={index} style={[styles.upcomingItem, index === upcomingDoses.length - 1 && styles.upcomingItemLast]}>
                  <View style={styles.upcomingDot} />
                  <View style={styles.upcomingInfo}>
                    <Text style={styles.upcomingName}>{dose.peptide_name}</Text>
                    <Text style={styles.upcomingDose}>{dose.dose_mcg} mcg</Text>
                  </View>
                  {dose.reminder_time && (
                    <Text style={styles.upcomingTime}>{formatTime(dose.reminder_time)}</Text>
                  )}
                </View>
              ))}
            </View>
          </>
        )}

        {/* Reminder List */}
        <Text style={styles.sectionTitle}>Active Reminders</Text>
        
        {reminders.length > 0 ? (
          reminders.map((reminder, index) => (
            <View key={`${reminder.protocolId}-${reminder.peptideId}`} style={styles.reminderCard}>
              <View style={styles.reminderHeader}>
                <View style={styles.reminderInfo}>
                  <Text style={styles.reminderPeptide}>{reminder.peptideName}</Text>
                  <Text style={styles.reminderProtocol}>{reminder.protocolName}</Text>
                </View>
                <Switch
                  value={reminder.enabled && notificationsEnabled}
                  onValueChange={() => toggleReminder(reminder)}
                  disabled={!notificationsEnabled}
                  trackColor={{ false: theme.colors.border, true: theme.colors.accent }}
                  thumbColor={theme.colors.text}
                />
              </View>
              
              <View style={styles.reminderDetails}>
                <View style={styles.reminderDetail}>
                  <Ionicons name="time" size={16} color={theme.colors.accent} />
                  <Text style={styles.reminderDetailText}>{formatTime(reminder.reminderTime)}</Text>
                </View>
                <View style={styles.reminderDetail}>
                  <Ionicons name="calendar" size={16} color={theme.colors.textSecondary} />
                  <Text style={styles.reminderDetailText}>{getScheduleLabel(reminder.scheduleType)}</Text>
                </View>
                <View style={styles.reminderDetail}>
                  <Ionicons name="flask" size={16} color={theme.colors.textSecondary} />
                  <Text style={styles.reminderDetailText}>{reminder.doseMcg} mcg</Text>
                </View>
              </View>
              
              {reminder.enabled && notificationsEnabled && (
                <View style={styles.nudgeInfo}>
                  <Ionicons name="alarm" size={14} color={theme.colors.warning} />
                  <Text style={styles.nudgeInfoText}>
                    Nudge reminder 30 min later if not logged
                  </Text>
                </View>
              )}
            </View>
          ))
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="notifications-off-outline" size={48} color={theme.colors.textMuted} />
            <Text style={styles.emptyText}>No reminders set</Text>
            <Text style={styles.emptySubtext}>
              Create a protocol with reminder times to get dose notifications
            </Text>
            <TouchableOpacity
              style={styles.createButton}
              onPress={() => router.push('/protocol/create')}
            >
              <Text style={styles.createButtonText}>Create Protocol</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Info Card */}
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>How Reminders Work</Text>
          <View style={styles.infoItem}>
            <Ionicons name="notifications" size={16} color={theme.colors.accent} />
            <Text style={styles.infoText}>Primary reminder at your scheduled time</Text>
          </View>
          <View style={styles.infoItem}>
            <Ionicons name="alarm" size={16} color={theme.colors.warning} />
            <Text style={styles.infoText}>Smart nudge 30 min later if dose is not logged</Text>
          </View>
          <View style={styles.infoItem}>
            <Ionicons name="checkmark-circle" size={16} color={theme.colors.success} />
            <Text style={styles.infoText}>Log your dose to dismiss the nudge</Text>
          </View>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  backButton: {
    padding: theme.spacing.xs,
  },
  headerTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: 'bold',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: theme.spacing.md,
  },
  masterToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  masterToggleInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  masterToggleText: {
    flex: 1,
  },
  masterToggleTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  masterToggleSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  webNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: theme.colors.warning + '15',
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  webNoticeText: {
    flex: 1,
    color: theme.colors.warning,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
  },
  permissionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.lg,
    gap: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.colors.accent,
  },
  permissionButtonText: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
    marginBottom: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  upcomingCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  upcomingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  upcomingItemLast: {
    borderBottomWidth: 0,
  },
  upcomingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.accent,
    marginRight: theme.spacing.md,
  },
  upcomingInfo: {
    flex: 1,
  },
  upcomingName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  upcomingDose: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  upcomingTime: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  reminderCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  reminderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.sm,
  },
  reminderInfo: {
    flex: 1,
  },
  reminderPeptide: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: '600',
  },
  reminderProtocol: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
  },
  reminderDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.md,
  },
  reminderDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  reminderDetailText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  nudgeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: theme.spacing.sm,
    paddingTop: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  nudgeInfoText: {
    color: theme.colors.warning,
    fontSize: theme.fontSize.xs,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.xxl,
  },
  emptyText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    marginTop: theme.spacing.md,
  },
  emptySubtext: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    marginTop: theme.spacing.xs,
    textAlign: 'center',
  },
  createButton: {
    backgroundColor: theme.colors.accent,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    marginTop: theme.spacing.md,
  },
  createButtonText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  infoCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    marginTop: theme.spacing.lg,
  },
  infoTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
    marginBottom: theme.spacing.md,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  infoText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    flex: 1,
  },
});
