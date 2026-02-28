import { Platform, AppState, AppStateStatus } from 'react-native';
import Constants from 'expo-constants';
import { widgetAPI } from './api';

// App group identifier - must match the one in app.json and widget config
const APP_GROUP = 'group.com.peptrack.app.widget';

// We'll conditionally import the native module
let SharedGroupPreferences: any = null;

// Initialize the native module only on iOS
if (Platform.OS === 'ios') {
  try {
    SharedGroupPreferences = require('react-native-shared-group-preferences').default;
  } catch (error) {
    console.log('SharedGroupPreferences not available:', error);
  }
}

export interface WidgetData {
  next_dose: {
    peptide_name: string;
    dose_mcg: number;
    dose_unit: string;
    scheduled_datetime: string;
    source: string;
    is_logged: boolean;
  } | null;
  upcoming_doses: Array<{
    peptide_name: string;
    dose_mcg: number;
    reminder_time: string;
    is_logged: boolean;
  }>;
  current_streak: number;
  doses_completed_today: number;
  doses_remaining_today: number;
  adherence_pct: number;
  weekly_adherence: Array<{
    day: string;
    date: string;
    completed: number;
    expected: number;
    pct: number;
  }>;
  last_updated: string;
}

/**
 * Sync widget data from the API to the iOS widget via shared preferences
 */
export async function syncWidgetData(): Promise<boolean> {
  if (Platform.OS !== 'ios' || !SharedGroupPreferences) {
    console.log('Widget sync: Not iOS or SharedGroupPreferences not available');
    return false;
  }

  try {
    // Fetch the full widget data from the API (includes adherence, weekly, schedule)
    const data = await widgetAPI.getData();
    
    // Save to shared preferences for the widget to read
    const widgetPayload = JSON.stringify(data);
    await SharedGroupPreferences.setItem('widgetData', widgetPayload, APP_GROUP);
    
    console.log('Widget data synced successfully:', {
      streak: data.current_streak,
      adherence: data.adherence_pct,
      remaining: data.doses_remaining_today,
    });
    return true;
  } catch (error) {
    console.error('Failed to sync widget data:', error);
    return false;
  }
}

/**
 * Clear widget data from shared preferences
 */
export async function clearWidgetData(): Promise<void> {
  if (Platform.OS !== 'ios' || !SharedGroupPreferences) {
    return;
  }

  try {
    await SharedGroupPreferences.setItem('widgetData', '', APP_GROUP);
    console.log('Widget data cleared');
  } catch (error) {
    console.error('Failed to clear widget data:', error);
  }
}

/**
 * Reload all widget timelines (triggers widget refresh)
 * This requires native code to call WidgetCenter.shared.reloadAllTimelines()
 * For now, we'll rely on the widget's automatic refresh policy
 */
export function reloadWidgets(): void {
  // In a full implementation, you would bridge to native code:
  // WidgetKit.WidgetCenter.shared.reloadAllTimelines()
  // For now, the widget will refresh based on its timeline policy
  console.log('Widget reload requested - widget will refresh on its timeline');
}

// Track app state for automatic syncing
let appStateSubscription: any = null;
let syncInterval: ReturnType<typeof setInterval> | null = null;

/**
 * Start automatic widget sync when app state changes
 */
export function startWidgetSync(): void {
  if (Platform.OS !== 'ios') {
    return;
  }

  // Initial sync
  syncWidgetData();

  // Sync when app comes to foreground
  appStateSubscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
    if (nextAppState === 'active') {
      // App came to foreground, sync widget data
      syncWidgetData();
    } else if (nextAppState === 'background') {
      // App going to background, do a final sync
      syncWidgetData();
    }
  });

  // Also sync periodically while app is active (every 5 minutes)
  syncInterval = setInterval(() => {
    if (AppState.currentState === 'active') {
      syncWidgetData();
    }
  }, 5 * 60 * 1000);
}

/**
 * Stop automatic widget sync
 */
export function stopWidgetSync(): void {
  if (appStateSubscription) {
    appStateSubscription.remove();
    appStateSubscription = null;
  }

  if (syncInterval) {
    clearInterval(syncInterval);
    syncInterval = null;
  }
}

/**
 * Hook to manage widget sync lifecycle
 * Call this in your main App component
 */
export function useWidgetSync(isAuthenticated: boolean): void {
  if (Platform.OS !== 'ios') {
    return;
  }

  // This will be called from components using useEffect
  if (isAuthenticated) {
    startWidgetSync();
  } else {
    stopWidgetSync();
    clearWidgetData();
  }
}

export default {
  syncWidgetData,
  clearWidgetData,
  reloadWidgets,
  startWidgetSync,
  stopWidgetSync,
  useWidgetSync,
};
