import React, { useEffect, useRef } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import { useAuthStore } from '../src/store/authStore';
import { useThemeStore } from '../src/store/themeStore';
import { theme, useTheme } from '../src/utils/theme';
import { registerForPushNotifications, setupNotificationListeners } from '../src/services/notifications';
import { startWidgetSync, stopWidgetSync, clearWidgetData, syncWidgetData } from '../src/services/widgetSync';
import * as Notifications from 'expo-notifications';

export default function RootLayout() {
  const { isLoading, isAuthenticated, checkAuth } = useAuthStore();
  const { loadPreset } = useThemeStore();
  const t = useTheme();
  const segments = useSegments();
  const router = useRouter();
  const notificationListener = useRef<(() => void) | null>(null);

  useEffect(() => {
    loadPreset();
    checkAuth();
    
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

    return () => {
      if (notificationListener.current) {
        notificationListener.current();
      }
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
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={theme.colors.accent} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.colors.background },
          headerTintColor: theme.colors.text,
          headerTitleStyle: { fontWeight: '600' },
          contentStyle: { backgroundColor: theme.colors.background },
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
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="friends-list" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="index" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: theme.colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
