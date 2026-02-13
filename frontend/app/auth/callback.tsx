import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { theme } from '../../src/utils/theme';
import { authAPI } from '../../src/services/api';
import { useAuthStore } from '../../src/store/authStore';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function AuthCallback() {
  const router = useRouter();
  const hasProcessed = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const { setUser, setToken } = useAuthStore();

  useEffect(() => {
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const processOAuth = async () => {
      try {
        // Get session_id from URL hash (fragment)
        const hash = typeof window !== 'undefined' ? window.location.hash : '';
        const sessionIdMatch = hash.match(/session_id=([^&]+)/);
        
        if (!sessionIdMatch) {
          setError('No session ID found');
          setTimeout(() => router.replace('/auth/login'), 2000);
          return;
        }

        const sessionId = sessionIdMatch[1];
        
        // Exchange session_id for user data via backend
        const response = await authAPI.processGoogleAuth(sessionId);
        
        if (response.access_token && response.user) {
          // Store the token
          await AsyncStorage.setItem('token', response.access_token);
          setToken(response.access_token);
          setUser(response.user);
          
          // Navigate to app or onboarding
          if (!response.user.onboarding_completed) {
            router.replace('/onboarding');
          } else {
            router.replace('/(tabs)');
          }
        } else {
          throw new Error('Invalid response from server');
        }
      } catch (err: any) {
        console.error('OAuth callback error:', err);
        setError(err.message || 'Authentication failed');
        setTimeout(() => router.replace('/auth/login'), 3000);
      }
    };

    processOAuth();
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
          <Text style={styles.text}>Completing sign in...</Text>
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
