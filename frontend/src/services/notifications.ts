import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authAPI } from './api';

// Configure notification handler
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// Request permissions and register token with backend
export async function registerForPushNotifications(): Promise<string | null> {
  let token = null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'PepTrack Reminders',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#00E676',
    });
  }

  if (Device.isDevice) {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.log('Failed to get push token for push notification!');
      return null;
    }

    try {
      token = (await Notifications.getExpoPushTokenAsync()).data;
      await AsyncStorage.setItem('pushToken', token);
      
      // Register push token with backend for remote notifications
      try {
        await authAPI.registerPushToken(token);
        console.log('Push token registered with backend');
      } catch (error) {
        console.log('Error registering push token with backend:', error);
      }
    } catch (error) {
      console.log('Error getting push token:', error);
    }
  } else {
    console.log('Must use physical device for Push Notifications');
  }

  return token;
}

// Schedule a local notification for a dose reminder
export async function scheduleDoseReminder(
  peptideName: string,
  doseMcg: number,
  reminderTime: string, // HH:MM format
  scheduleType: string,
  identifier?: string
): Promise<string | null> {
  try {
    // Parse time
    const [hours, minutes] = reminderTime.split(':').map(Number);
    
    // Calculate trigger - use type assertion for compatibility
    const trigger = {
      type: 'daily' as const,
      hour: hours,
      minute: minutes,
      repeats: true,
    };

    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: `💉 Time for ${peptideName}`,
        body: `Don't forget your ${doseMcg} mcg dose!`,
        data: { peptideName, doseMcg, type: 'dose_reminder' },
        sound: true,
        priority: Notifications.AndroidNotificationPriority.HIGH,
      },
      trigger: trigger as any,
      identifier: identifier || `dose_${peptideName}_${reminderTime}`,
    });

    return notificationId;
  } catch (error) {
    console.error('Error scheduling notification:', error);
    return null;
  }
}

// Schedule a nudge notification (30 min after scheduled time if dose not logged)
export async function scheduleNudgeReminder(
  peptideName: string,
  doseMcg: number,
  originalTime: string // HH:MM format
): Promise<string | null> {
  try {
    const [hours, minutes] = originalTime.split(':').map(Number);
    
    // Add 30 minutes
    let nudgeMinutes = minutes + 30;
    let nudgeHours = hours;
    if (nudgeMinutes >= 60) {
      nudgeMinutes -= 60;
      nudgeHours += 1;
    }
    if (nudgeHours >= 24) {
      nudgeHours = 0;
    }

    const trigger = {
      type: 'daily' as const,
      hour: nudgeHours,
      minute: nudgeMinutes,
      repeats: true,
    };

    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title: `⏰ Reminder: ${peptideName}`,
        body: `You haven't logged your ${doseMcg} mcg dose yet. Stay on track!`,
        data: { peptideName, doseMcg, type: 'nudge_reminder' },
        sound: true,
        priority: Notifications.AndroidNotificationPriority.HIGH,
      },
      trigger: trigger as any,
      identifier: `nudge_${peptideName}_${originalTime}`,
    });

    return notificationId;
  } catch (error) {
    console.error('Error scheduling nudge notification:', error);
    return null;
  }
}

// Send a motivation notification
export async function sendMotivationNotification(
  fromUserName: string,
  message: string
): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `💪 ${fromUserName} sent you motivation!`,
      body: message || 'Keep going! You\'ve got this!',
      data: { type: 'motivation', fromUserName },
      sound: true,
    },
    trigger: null, // Immediate
  });
}

// Cancel a specific notification
export async function cancelNotification(identifier: string): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(identifier);
}

// Cancel all notifications for a peptide
export async function cancelPeptideNotifications(peptideName: string): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  
  for (const notification of scheduled) {
    if (notification.identifier.includes(peptideName)) {
      await Notifications.cancelScheduledNotificationAsync(notification.identifier);
    }
  }
}

// Cancel all scheduled notifications
export async function cancelAllNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

// Get all scheduled notifications
export async function getScheduledNotifications(): Promise<Notifications.NotificationRequest[]> {
  return await Notifications.getAllScheduledNotificationsAsync();
}

// Setup notification listeners
export function setupNotificationListeners(
  onNotificationReceived?: (notification: Notifications.Notification) => void,
  onNotificationResponse?: (response: Notifications.NotificationResponse) => void
) {
  const receivedSubscription = Notifications.addNotificationReceivedListener((notification) => {
    console.log('Notification received:', notification);
    onNotificationReceived?.(notification);
  });

  const responseSubscription = Notifications.addNotificationResponseReceivedListener((response) => {
    console.log('Notification response:', response);
    onNotificationResponse?.(response);
  });

  return () => {
    receivedSubscription.remove();
    responseSubscription.remove();
  };
}

// Get badge count
export async function getBadgeCount(): Promise<number> {
  return await Notifications.getBadgeCountAsync();
}

// Set badge count
export async function setBadgeCount(count: number): Promise<void> {
  await Notifications.setBadgeCountAsync(count);
}
