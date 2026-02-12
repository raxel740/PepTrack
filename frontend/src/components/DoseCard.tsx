import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../utils/theme';
import { ScheduledDose } from '../types';

interface DoseCardProps {
  dose: ScheduledDose;
  onLog: () => Promise<void>;
}

export const DoseCard: React.FC<DoseCardProps> = ({ dose, onLog }) => {
  const [loading, setLoading] = useState(false);
  const [logged, setLogged] = useState(dose.is_logged);
  
  const handleLog = async () => {
    if (logged || loading) return;
    setLoading(true);
    try {
      await onLog();
      setLogged(true);
    } catch (error) {
      console.error('Failed to log dose:', error);
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <View style={[styles.container, logged && styles.containerLogged]}>
      <View style={styles.info}>
        <Text style={styles.peptideName}>{dose.peptide_name}</Text>
        <Text style={styles.dose}>{dose.dose_mcg} mcg</Text>
        {dose.reminder_time && (
          <View style={styles.timeContainer}>
            <Ionicons name="time-outline" size={12} color={theme.colors.textSecondary} />
            <Text style={styles.time}>{dose.reminder_time}</Text>
          </View>
        )}
      </View>
      
      <TouchableOpacity
        style={[styles.logButton, logged && styles.logButtonLogged]}
        onPress={handleLog}
        disabled={logged || loading}
      >
        {loading ? (
          <ActivityIndicator size="small" color={theme.colors.background} />
        ) : logged ? (
          <Ionicons name="checkmark" size={24} color={theme.colors.background} />
        ) : (
          <Ionicons name="add" size={24} color={theme.colors.background} />
        )}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.accent,
  },
  containerLogged: {
    borderLeftColor: theme.colors.success,
    opacity: 0.8,
  },
  info: {
    flex: 1,
  },
  peptideName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: '600',
  },
  dose: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.md,
    marginTop: 2,
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  time: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  logButton: {
    width: 48,
    height: 48,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logButtonLogged: {
    backgroundColor: theme.colors.success,
  },
});
