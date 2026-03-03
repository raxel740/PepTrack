import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme, useTheme } from '../src/utils/theme';
import { dosesAPI } from '../src/services/api';
import { syncWidgetData } from '../src/services/widgetSync';

export default function QuickLogScreen() {
  const router = useRouter();
  const t = useTheme();
  const params = useLocalSearchParams();
  const [loading, setLoading] = useState(false);
  const [logged, setLogged] = useState(false);

  const peptideName = params.peptide_name as string;
  const dose = parseFloat(params.dose as string) || 0;
  const unit = (params.unit as string) || 'mcg';
  const peptideId = params.peptide_id as string | undefined;

  const handleLogDose = async () => {
    if (loading || logged) return;

    setLoading(true);
    try {
      await dosesAPI.logDose({
        peptide_id: peptideId || 'manual',
        peptide_name: peptideName,
        dose_mcg: dose,
        unit: unit,
        timestamp: new Date().toISOString(),
      });

      // Sync widget data after logging
      await syncWidgetData();

      setLogged(true);
      
      // Show success and navigate back after a delay
      setTimeout(() => {
        router.replace('/(tabs)/protocol');
      }, 1500);
    } catch (error) {
      console.error('Failed to log dose:', error);
      Alert.alert('Error', 'Failed to log dose. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    router.back();
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {/* Header Icon */}
        <View style={styles.iconContainer}>
          {logged ? (
            <Ionicons name="checkmark-circle" size={80} color={t.colors.success} />
          ) : (
            <Ionicons name={"syringe" as any} size={80} color={t.colors.accent} />
          )}
        </View>

        {/* Title */}
        <Text style={styles.title}>
          {logged ? 'Dose Logged!' : 'Quick Log'}
        </Text>

        {/* Dose Info Card */}
        <View style={styles.doseCard}>
          <Text style={styles.peptideName}>{peptideName}</Text>
          <Text style={styles.doseAmount}>
            {dose} <Text style={styles.doseUnit}>{unit}</Text>
          </Text>
          <Text style={styles.timestamp}>
            {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>

        {/* Action Buttons */}
        {!logged && (
          <View style={styles.buttons}>
            <TouchableOpacity
              style={styles.logButton}
              onPress={handleLogDose}
              disabled={loading}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator color={t.colors.background} />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={24} color={t.colors.background} />
                  <Text style={styles.logButtonText}>Log This Dose</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleCancel}
              disabled={loading}
              activeOpacity={0.8}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Success Message */}
        {logged && (
          <View style={styles.successMessage}>
            <Ionicons name="flame" size={20} color={t.colors.warning} />
            <Text style={styles.successText}>Keep up the streak!</Text>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.xl,
  },
  iconContainer: {
    marginBottom: theme.spacing.lg,
  },
  title: {
    color: theme.colors.text,
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: theme.spacing.xl,
  },
  doseCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing.xl,
    width: '100%',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    marginBottom: theme.spacing.xl,
  },
  peptideName: {
    color: theme.colors.text,
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: theme.spacing.sm,
  },
  doseAmount: {
    color: theme.colors.accent,
    fontSize: 36,
    fontWeight: 'bold',
    marginBottom: theme.spacing.sm,
  },
  doseUnit: {
    fontSize: 20,
    fontWeight: 'normal',
  },
  timestamp: {
    color: theme.colors.textSecondary,
    fontSize: 16,
  },
  buttons: {
    width: '100%',
    gap: theme.spacing.md,
  },
  logButton: {
    backgroundColor: theme.colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.borderRadius.lg,
  },
  logButtonText: {
    color: theme.colors.background,
    fontSize: 18,
    fontWeight: '600',
  },
  cancelButton: {
    backgroundColor: theme.colors.glass,
    paddingVertical: theme.spacing.md,
    borderRadius: theme.borderRadius.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  cancelButtonText: {
    color: theme.colors.textSecondary,
    fontSize: 16,
    fontWeight: '500',
  },
  successMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  successText: {
    color: theme.colors.warning,
    fontSize: 16,
    fontWeight: '500',
  },
});
