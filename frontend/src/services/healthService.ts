import { Platform } from 'react-native';

// Types for health data
export interface HealthData {
  steps: number;
  distance: number; // in meters
  activeEnergy: number; // in calories
  lastSynced: string;
}

export interface DoseHealthRecord {
  peptideName: string;
  doseMcg: number;
  timestamp: string;
}

// Platform-specific imports will be done conditionally
let AppleHealthKit: any = null;
let HealthConnect: any = null;

// Initialize platform-specific modules
if (Platform.OS === 'ios') {
  try {
    AppleHealthKit = require('react-native-health').default;
  } catch (e) {
    console.log('Apple HealthKit not available');
  }
} else if (Platform.OS === 'android') {
  try {
    HealthConnect = require('react-native-health-connect');
  } catch (e) {
    console.log('Health Connect not available');
  }
}

// iOS HealthKit permissions
const healthKitPermissions = {
  permissions: {
    read: [
      'StepCount',
      'DistanceWalkingRunning',
      'ActiveEnergyBurned',
      'Height',
      'Weight',
    ],
    write: [],
  },
};

// Android Health Connect permissions
const healthConnectPermissions = [
  { accessType: 'read', recordType: 'Steps' },
  { accessType: 'read', recordType: 'Distance' },
  { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
  { accessType: 'read', recordType: 'Height' },
  { accessType: 'read', recordType: 'Weight' },
];

/**
 * Check if health integration is available on this platform
 */
export function isHealthAvailable(): boolean {
  if (Platform.OS === 'ios') {
    return AppleHealthKit !== null;
  } else if (Platform.OS === 'android') {
    return HealthConnect !== null;
  }
  return false;
}

/**
 * Initialize health integration and request permissions
 */
export async function initializeHealth(): Promise<boolean> {
  if (Platform.OS === 'web') {
    console.log('Health integration not available on web');
    return false;
  }

  try {
    if (Platform.OS === 'ios' && AppleHealthKit) {
      return new Promise((resolve) => {
        AppleHealthKit.initHealthKit(healthKitPermissions, (error: any) => {
          if (error) {
            console.log('HealthKit init error:', error);
            resolve(false);
          } else {
            console.log('HealthKit initialized');
            resolve(true);
          }
        });
      });
    } else if (Platform.OS === 'android' && HealthConnect) {
      // Initialize Health Connect
      const isInitialized = await HealthConnect.initialize();
      if (!isInitialized) {
        console.log('Health Connect not initialized');
        return false;
      }

      // Request permissions
      await HealthConnect.requestPermission(healthConnectPermissions);
      console.log('Health Connect permissions granted');
      return true;
    }
  } catch (error) {
    console.error('Health initialization error:', error);
  }

  return false;
}

/**
 * Get today's health data (steps, distance, calories)
 */
export async function getTodayHealthData(): Promise<HealthData | null> {
  if (Platform.OS === 'web') {
    return null;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const startDate = today.toISOString();
  const endDate = new Date().toISOString();

  try {
    if (Platform.OS === 'ios' && AppleHealthKit) {
      return new Promise((resolve) => {
        const options = {
          startDate,
          endDate,
          includeManuallyAdded: true,
        };

        let healthData: HealthData = {
          steps: 0,
          distance: 0,
          activeEnergy: 0,
          lastSynced: new Date().toISOString(),
        };

        // Get steps
        AppleHealthKit.getStepCount(options, (err: any, results: any) => {
          if (!err && results) {
            healthData.steps = results.value || 0;
          }

          // Get distance
          AppleHealthKit.getDistanceWalkingRunning(options, (err: any, results: any) => {
            if (!err && results) {
              healthData.distance = results.value || 0;
            }

            // Get active energy
            AppleHealthKit.getActiveEnergyBurned(options, (err: any, results: any) => {
              if (!err && results) {
                healthData.activeEnergy = results.value || 0;
              }
              resolve(healthData);
            });
          });
        });
      });
    } else if (Platform.OS === 'android' && HealthConnect) {
      const healthData: HealthData = {
        steps: 0,
        distance: 0,
        activeEnergy: 0,
        lastSynced: new Date().toISOString(),
      };

      // Get steps
      const stepsRecords = await HealthConnect.readRecords('Steps', {
        timeRangeFilter: {
          operator: 'between',
          startTime: startDate,
          endTime: endDate,
        },
      });
      if (stepsRecords?.records) {
        healthData.steps = stepsRecords.records.reduce(
          (sum: number, record: any) => sum + (record.count || 0),
          0
        );
      }

      // Get distance
      const distanceRecords = await HealthConnect.readRecords('Distance', {
        timeRangeFilter: {
          operator: 'between',
          startTime: startDate,
          endTime: endDate,
        },
      });
      if (distanceRecords?.records) {
        healthData.distance = distanceRecords.records.reduce(
          (sum: number, record: any) => sum + (record.distance?.inMeters || 0),
          0
        );
      }

      // Get active calories
      const caloriesRecords = await HealthConnect.readRecords('ActiveCaloriesBurned', {
        timeRangeFilter: {
          operator: 'between',
          startTime: startDate,
          endTime: endDate,
        },
      });
      if (caloriesRecords?.records) {
        healthData.activeEnergy = caloriesRecords.records.reduce(
          (sum: number, record: any) => sum + (record.energy?.inKilocalories || 0),
          0
        );
      }

      return healthData;
    }
  } catch (error) {
    console.error('Error getting health data:', error);
  }

  return null;
}

/**
 * Get health data for a date range
 */
export async function getHealthDataRange(
  startDate: string,
  endDate: string
): Promise<HealthData | null> {
  if (Platform.OS === 'web') {
    return null;
  }

  try {
    if (Platform.OS === 'ios' && AppleHealthKit) {
      return new Promise((resolve) => {
        const options = {
          startDate,
          endDate,
          includeManuallyAdded: true,
        };

        let healthData: HealthData = {
          steps: 0,
          distance: 0,
          activeEnergy: 0,
          lastSynced: new Date().toISOString(),
        };

        AppleHealthKit.getStepCount(options, (err: any, results: any) => {
          if (!err && results) {
            healthData.steps = results.value || 0;
          }

          AppleHealthKit.getDistanceWalkingRunning(options, (err: any, results: any) => {
            if (!err && results) {
              healthData.distance = results.value || 0;
            }

            AppleHealthKit.getActiveEnergyBurned(options, (err: any, results: any) => {
              if (!err && results) {
                healthData.activeEnergy = results.value || 0;
              }
              resolve(healthData);
            });
          });
        });
      });
    } else if (Platform.OS === 'android' && HealthConnect) {
      const healthData: HealthData = {
        steps: 0,
        distance: 0,
        activeEnergy: 0,
        lastSynced: new Date().toISOString(),
      };

      const stepsRecords = await HealthConnect.readRecords('Steps', {
        timeRangeFilter: {
          operator: 'between',
          startTime: startDate,
          endTime: endDate,
        },
      });
      if (stepsRecords?.records) {
        healthData.steps = stepsRecords.records.reduce(
          (sum: number, record: any) => sum + (record.count || 0),
          0
        );
      }

      const distanceRecords = await HealthConnect.readRecords('Distance', {
        timeRangeFilter: {
          operator: 'between',
          startTime: startDate,
          endTime: endDate,
        },
      });
      if (distanceRecords?.records) {
        healthData.distance = distanceRecords.records.reduce(
          (sum: number, record: any) => sum + (record.distance?.inMeters || 0),
          0
        );
      }

      const caloriesRecords = await HealthConnect.readRecords('ActiveCaloriesBurned', {
        timeRangeFilter: {
          operator: 'between',
          startTime: startDate,
          endTime: endDate,
        },
      });
      if (caloriesRecords?.records) {
        healthData.activeEnergy = caloriesRecords.records.reduce(
          (sum: number, record: any) => sum + (record.energy?.inKilocalories || 0),
          0
        );
      }

      return healthData;
    }
  } catch (error) {
    console.error('Error getting health data range:', error);
  }

  return null;
}

/**
 * Check health integration authorization status
 */
export async function checkHealthAuthorization(): Promise<'authorized' | 'denied' | 'notDetermined'> {
  if (Platform.OS === 'web') {
    return 'denied';
  }

  try {
    if (Platform.OS === 'ios' && AppleHealthKit) {
      return new Promise((resolve) => {
        AppleHealthKit.getAuthStatus(healthKitPermissions, (err: any, results: any) => {
          if (err) {
            resolve('denied');
          } else {
            // Check if all permissions are granted
            const status = results?.permissions?.read?.every((p: number) => p === 2)
              ? 'authorized'
              : results?.permissions?.read?.some((p: number) => p === 0)
              ? 'notDetermined'
              : 'denied';
            resolve(status);
          }
        });
      });
    } else if (Platform.OS === 'android' && HealthConnect) {
      const grantedPermissions = await HealthConnect.getGrantedPermissions();
      if (grantedPermissions && grantedPermissions.length > 0) {
        return 'authorized';
      }
      return 'notDetermined';
    }
  } catch (error) {
    console.error('Error checking health authorization:', error);
  }

  return 'denied';
}

/**
 * Open health app settings
 */
export function openHealthSettings(): void {
  if (Platform.OS === 'android' && HealthConnect) {
    HealthConnect.openHealthConnectSettings();
  }
  // iOS doesn't have a direct way to open Health settings from within the app
}

export default {
  isHealthAvailable,
  initializeHealth,
  getTodayHealthData,
  getHealthDataRange,
  checkHealthAuthorization,
  openHealthSettings,
};
