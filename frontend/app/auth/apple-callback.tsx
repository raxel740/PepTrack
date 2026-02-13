import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { theme } from '../../src/utils/theme';
import { authAPI } from '../../src/services/api';
import { useAuthStore } from '../../src/store/authStore';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function AppleAuthCallback() {
  const router = useRouter();
  const hasProcessed = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const { setUser } = useAuthStore();

  useEffect(() => {
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const processAppleAuth = async () => {
      try {
        // Get id_token from URL hash fragment
        const hash = typeof window !== 'undefined' ? window.location.hash : '';
        const idTokenMatch = hash.match(/id_token=([^&]+)/);

        if (!idTokenMatch) {
          setError('No identity token found');
          setTimeout(() => router.replace('/auth/login'), 2000);
          return;
        }

        const idToken = idTokenMatch[1];

        // Try to extract user name from the fragment (Apple includes it on first sign-in)
        let displayName: string | undefined;
        const userMatch = hash.match(/user=([^&]+)/);
        if (userMatch) {
          try {
            const userData = JSON.parse(decodeURIComponent(userMatch[1]));
            const firstName = userData?.name?.firstName || '';
            const lastName = userData?.name?.lastName || '';
            displayName = `${firstName} ${lastName}`.trim() || undefined;
          } catch {
            // User data parsing failed, continue without name
          }
        }

        // Exchange id_token for app token via backend
        const response = await authAPI.processAppleAuth(idToken, displayName);

        if (response.access_token && response.user) {
          await AsyncStorage.setItem('token', response.access_token);
          setUser(response.user);

          if (!response.user.onboarding_completed) {
            router.replace('/onboarding');
          } else {
            router.replace('/(tabs)');
          }
        } else {
          throw new Error('Invalid response from server');
        }
      } catch (err: any) {
        console.error('Apple OAuth callback error:', err);
        setError(err.message || 'Apple authentication failed');
        setTimeout(() => router.replace('/auth/login'), 3000);
      }
    };

    processAppleAuth();
  }, []);

  return (
    <View style={styles.container}>
      {error ? (
        <>
          <Text style={styles.errorText}>{error}</Text>
          <Text style={styles.subText}>Redirecting to login...</Text>
        </>
      ) : (
        <>
          <ActivityIndicator size="large" color={theme.colors.accent} />
          <Text style={styles.text}>Completing Apple sign in...</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.lg,
  },
  text: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    marginTop: theme.spacing.lg,
  },
  errorText: {
    color: theme.colors.error,
    fontSize: theme.fontSize.lg,
    textAlign: 'center',
  },
  subText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    marginTop: theme.spacing.sm,
  },
});
