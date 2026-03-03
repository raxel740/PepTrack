import React, { useEffect, useRef, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, ActivityIndicator, StyleSheet, Platform, Linking, AppState } from 'react-native';
import { useAuthStore } from '../src/store/authStore';
import { useThemeStore } from '../src/store/themeStore';
import { usePasscodeStore } from '../src/store/passcodeStore';
import { PasscodePad } from '../src/components/PasscodePad';
import { theme, useTheme } from '../src/utils/theme';
import { ThemeProvider } from '../src/context/ThemeContext';
import { registerForPushNotifications, setupNotificationListeners } from '../src/services/notifications';
import { startWidgetSync, stopWidgetSync, clearWidgetData, syncWidgetData } from '../src/services/widgetSync';
import * as Notifications from 'expo-notifications';

function RootLayoutContent() {
  const { isLoading, isAuthenticated, checkAuth } = useAuthStore();
  const { loadPreset } = useThemeStore();
  const { isLocked, isEnabled, isLoaded, loadPasscodeState, verifyPasscode, unlock, lock } = usePasscodeStore();
  const t = useTheme();
  const segments = useSegments();
  const router = useRouter();
  const notificationListener = useRef<(() => void) | null>(null);
  const appState = useRef(AppState.currentState);
  const [passcodeError, setPasscodeError] = useState('');

  // Handle deep links from widget
  const handleDeepLink = (url: string | null) => {
    if (!url) return;
    
    try {
      const parsedUrl = new URL(url);
      
      // Handle quicklog deep link from widget
      if (parsedUrl.host === 'quicklog') {
        const params = new URLSearchParams(parsedUrl.search);
        const peptideName = params.get('peptide_name') || '';
        const dose = params.get('dose') || '0';
        const unit = params.get('unit') || 'mcg';
        const peptideId = params.get('peptide_id') || '';
        
        // Navigate to quicklog screen with params
        router.push({
          pathname: '/quicklog',
          params: {
            peptide_name: peptideName,
            dose: dose,
            unit: unit,
            peptide_id: peptideId,
          },
        } as any);
      }
    } catch (error) {
      console.error('Error handling deep link:', error);
    }
  };

  useEffect(() => {
    loadPreset();
    checkAuth();
    loadPasscodeState();
    
    // Initialize push notifications
    const initNotifications = async () => {
      if (Platform.OS !== 'web') {
        await registerForPushNotifications();
      }
    };
    initNotifications();

    // Setup notification listeners
    notificationListener.current = setupNotificationListeners(
      (notification) => {
        // Handle notification received while app is open
        console.log('Notification received:', notification.request.content);
        // Also sync widget data when a notification is received
        if (Platform.OS === 'ios') {
          syncWidgetData();
        }
      },
      (response) => {
        // Handle notification tap
        const data = response.notification.request.content.data;
        if (data?.type === 'dose_reminder' || data?.type === 'nudge_reminder') {
          router.push('/(tabs)/protocol');
        } else if (data?.type === 'motivation') {
          router.push('/(tabs)/social');
        }
      }
    );

    // Handle initial deep link (when app is opened via URL)
    const getInitialURL = async () => {
      const initialUrl = await Linking.getInitialURL();
      if (initialUrl) {
        // Wait for auth to complete before handling deep link
        setTimeout(() => handleDeepLink(initialUrl), 500);
      }
    };
    getInitialURL();

    // Listen for deep links while app is running
    const linkingSubscription = Linking.addEventListener('url', (event) => {
      handleDeepLink(event.url);
    });

    // AppState listener — lock when app goes to background (native only)
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (appState.current.match(/active/) && nextState.match(/inactive|background/)) {
        lock();
      }
      appState.current = nextState;
    });

    return () => {
      if (notificationListener.current) {
        notificationListener.current();
      }
      linkingSubscription.remove();
      appStateSubscription.remove();
    };
  }, []);

  // Manage widget sync based on authentication state
  useEffect(() => {
    if (isLoading) return;

    if (isAuthenticated && Platform.OS === 'ios') {
      // Start widget sync when user is authenticated
      startWidgetSync();
    } else if (!isAuthenticated && Platform.OS === 'ios') {
      // Stop widget sync and clear data when user logs out
      stopWidgetSync();
      clearWidgetData();
    }

    return () => {
      if (Platform.OS === 'ios') {
        stopWidgetSync();
      }
    };
  }, [isAuthenticated, isLoading]);

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === 'auth';
    const inOnboarding = segments[0] === 'onboarding';
    const inAuthCallback = segments[0] === 'auth' && segments[1] === 'callback';

    if (!isAuthenticated && !inAuthGroup && !inAuthCallback) {
      router.replace('/auth/login');
    } else if (isAuthenticated && inAuthGroup) {
      // Check onboarding status
      const user = useAuthStore.getState().user;
      if (user && !user.onboarding_completed) {
        router.replace('/onboarding');
      } else {
        router.replace('/(tabs)');
      }
    }
  }, [isAuthenticated, isLoading, segments]);

  if (isLoading) {
    return (
      <View style={[styles.loading, { backgroundColor: t.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.accent} />
      </View>
    );
  }

  // Show lock screen overlay when passcode is enabled and app is locked
  if (isLoaded && isLocked && isAuthenticated) {
    return (
      <View style={[styles.lockOverlay, { backgroundColor: t.colors.background }]} data-testid="passcode-lock-screen">
        <StatusBar style="light" />
        <PasscodePad
          mode="unlock"
          onComplete={async (pin) => {
            const valid = await verifyPasscode(pin);
            if (valid) {
              setPasscodeError('');
              unlock();
            } else {
              setPasscodeError('Incorrect passcode');
            }
          }}
          error={passcodeError}
        />
      </View>
    );
  }

  return (
    <>
      <StatusBar style={t.colors.background === '#050508' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: t.colors.background },
          headerTintColor: t.colors.text,
          headerTitleStyle: { fontWeight: '600' },
          contentStyle: { backgroundColor: t.colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="auth/login" options={{ headerShown: false }} />
        <Stack.Screen name="auth/register" options={{ headerShown: false }} />
        <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
        <Stack.Screen name="protocol/create" options={{ title: 'Create Protocol', presentation: 'modal' }} />
        <Stack.Screen name="protocol/[id]" options={{ title: 'Edit Protocol', presentation: 'modal' }} />
        <Stack.Screen name="social/search" options={{ title: 'Find Friends', presentation: 'modal' }} />
        <Stack.Screen name="social/requests" options={{ title: 'Friend Requests', presentation: 'modal' }} />
        <Stack.Screen name="social/leaderboard" options={{ title: 'Leaderboard' }} />
        <Stack.Screen name="settings" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="resources" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="peptide-request" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="reminders" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="widget-reminders" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="quicklog" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
        <Stack.Screen name="export-reports" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="stacking-presets" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="health-integration" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="friends-list" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="index" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <RootLayoutContent />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  lockOverlay: {
    flex: 1,
  },
});
