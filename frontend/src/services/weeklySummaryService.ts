import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { dosesAPI } from './api';

const WEEKLY_SUMMARY_NOTIFICATION_ID_KEY = 'weekly_summary_notification_id';
const WEEKLY_SUMMARY_ENABLED_KEY = 'weekly_summary_enabled';
const WEEKLY_SUMMARY_DAY_KEY = 'weekly_summary_day'; // 1-7 (Monday-Sunday)
const WEEKLY_SUMMARY_HOUR_KEY = 'weekly_summary_hour';

export interface WeeklySummary {
  totalDoses: number;
  uniquePeptides: number;
  daysWithDoses: number;
  adherenceRate: number;
  currentStreak: number;
  bestDay: string;
  topPeptide: string;
}

/**
 * Calculate weekly summary data
 */
export async function calculateWeeklySummary(): Promise<WeeklySummary> {
  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(endDate.getDate() - 7);

  try {
    const doses = await dosesAPI.getAll(
      startDate.toISOString().split('T')[0],
      endDate.toISOString().split('T')[0]
    );

    // Calculate stats
    const uniquePeptides = new Set(doses.map((d: any) => d.peptide_name)).size;
    const daysWithDoses = new Set(doses.map((d: any) => d.scheduled_date)).size;
    
    // Find best day
    const dayCount: { [key: string]: number } = {};
    const peptideCount: { [key: string]: number } = {};
    
    doses.forEach((dose: any) => {
      const day = new Date(dose.scheduled_date).toLocaleDateString('en-US', { weekday: 'long' });
      dayCount[day] = (dayCount[day] || 0) + 1;
      peptideCount[dose.peptide_name] = (peptideCount[dose.peptide_name] || 0) + 1;
    });

    const bestDay = Object.entries(dayCount).sort((a, b) => b[1] - a[1])[0]?.[0] || 'N/A';
    const topPeptide = Object.entries(peptideCount).sort((a, b) => b[1] - a[1])[0]?.[0] || 'N/A';

    return {
      totalDoses: doses.length,
      uniquePeptides,
      daysWithDoses,
      adherenceRate: Math.round((daysWithDoses / 7) * 100),
      currentStreak: 0, // This should come from user profile
      bestDay,
      topPeptide,
    };
  } catch (error) {
    console.error('Error calculating weekly summary:', error);
    return {
      totalDoses: 0,
      uniquePeptides: 0,
      daysWithDoses: 0,
      adherenceRate: 0,
      currentStreak: 0,
      bestDay: 'N/A',
      topPeptide: 'N/A',
    };
  }
}

/**
 * Generate notification content for weekly summary
 */
function generateSummaryNotificationContent(summary: WeeklySummary): Notifications.NotificationContentInput {
  const emoji = summary.adherenceRate >= 80 ? '🔥' : summary.adherenceRate >= 50 ? '💪' : '📊';
  
  let body = `You logged ${summary.totalDoses} doses across ${summary.uniquePeptides} peptide${summary.uniquePeptides !== 1 ? 's' : ''} this week.`;
  
  if (summary.adherenceRate >= 80) {
    body += ` Amazing ${summary.adherenceRate}% adherence! Keep it up!`;
  } else if (summary.adherenceRate >= 50) {
    body += ` ${summary.adherenceRate}% adherence - good progress!`;
  } else {
    body += ` Let's aim for more consistency next week!`;
  }

  if (summary.topPeptide !== 'N/A') {
    body += ` Top peptide: ${summary.topPeptide}.`;
  }

  return {
    title: `${emoji} Your Weekly PepTrack Summary`,
    body,
    data: { type: 'weekly_summary' },
    sound: 'default',
  };
}

/**
 * Schedule weekly summary notification
 */
export async function scheduleWeeklySummary(
  weekday: number = 1, // 1 = Monday
  hour: number = 9,
  minute: number = 0
): Promise<string | null> {
  if (Platform.OS === 'web') {
    console.log('Weekly summary not available on web');
    return null;
  }

  try {
    // Cancel existing notification if any
    await cancelWeeklySummary();

    // Pre-calculate a summary for the notification content
    const summary = await calculateWeeklySummary();
    const content = generateSummaryNotificationContent(summary);

    // Schedule using TIME_INTERVAL for more reliable delivery
    // 7 days = 604800 seconds
    const notificationId = await Notifications.scheduleNotificationAsync({
      content,
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday,
        hour,
        minute,
        repeats: true,
      },
    });

    // Store the notification ID and settings
    await AsyncStorage.setItem(WEEKLY_SUMMARY_NOTIFICATION_ID_KEY, notificationId);
    await AsyncStorage.setItem(WEEKLY_SUMMARY_ENABLED_KEY, 'true');
    await AsyncStorage.setItem(WEEKLY_SUMMARY_DAY_KEY, String(weekday));
    await AsyncStorage.setItem(WEEKLY_SUMMARY_HOUR_KEY, String(hour));

    console.log('Weekly summary scheduled:', notificationId);
    return notificationId;
  } catch (error) {
    console.error('Error scheduling weekly summary:', error);
    return null;
  }
}

/**
 * Cancel weekly summary notification
 */
export async function cancelWeeklySummary(): Promise<void> {
  try {
    const existingId = await AsyncStorage.getItem(WEEKLY_SUMMARY_NOTIFICATION_ID_KEY);
    if (existingId) {
      await Notifications.cancelScheduledNotificationAsync(existingId);
      await AsyncStorage.removeItem(WEEKLY_SUMMARY_NOTIFICATION_ID_KEY);
    }
    await AsyncStorage.setItem(WEEKLY_SUMMARY_ENABLED_KEY, 'false');
  } catch (error) {
    console.error('Error canceling weekly summary:', error);
  }
}

/**
 * Check if weekly summary is enabled
 */
export async function isWeeklySummaryEnabled(): Promise<boolean> {
  try {
    const enabled = await AsyncStorage.getItem(WEEKLY_SUMMARY_ENABLED_KEY);
    return enabled === 'true';
  } catch {
    return false;
  }
}

/**
 * Get weekly summary settings
 */
export async function getWeeklySummarySettings(): Promise<{
  enabled: boolean;
  weekday: number;
  hour: number;
}> {
  try {
    const enabled = await AsyncStorage.getItem(WEEKLY_SUMMARY_ENABLED_KEY);
    const weekday = await AsyncStorage.getItem(WEEKLY_SUMMARY_DAY_KEY);
    const hour = await AsyncStorage.getItem(WEEKLY_SUMMARY_HOUR_KEY);

    return {
      enabled: enabled === 'true',
      weekday: weekday ? parseInt(weekday, 10) : 1,
      hour: hour ? parseInt(hour, 10) : 9,
    };
  } catch {
    return { enabled: false, weekday: 1, hour: 9 };
  }
}

/**
 * Update weekly summary notification content (call this periodically)
 * This refreshes the notification with the latest stats
 */
export async function updateWeeklySummaryContent(): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    const settings = await getWeeklySummarySettings();
    if (settings.enabled) {
      await scheduleWeeklySummary(settings.weekday, settings.hour);
    }
  } catch (error) {
    console.error('Error updating weekly summary:', error);
  }
}

/**
 * Send an immediate test notification for weekly summary
 */
export async function sendTestWeeklySummary(): Promise<void> {
  if (Platform.OS === 'web') {
    console.log('Test notification not available on web');
    return;
  }

  try {
    const summary = await calculateWeeklySummary();
    const content = generateSummaryNotificationContent(summary);

    await Notifications.scheduleNotificationAsync({
      content,
      trigger: null, // Send immediately
    });

    console.log('Test weekly summary sent');
  } catch (error) {
    console.error('Error sending test summary:', error);
  }
}

export default {
  calculateWeeklySummary,
  scheduleWeeklySummary,
  cancelWeeklySummary,
  isWeeklySummaryEnabled,
  getWeeklySummarySettings,
  updateWeeklySummaryContent,
  sendTestWeeklySummary,
};
