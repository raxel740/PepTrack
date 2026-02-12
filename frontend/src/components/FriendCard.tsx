import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../utils/theme';
import { Friend } from '../types';
import { motivationsAPI } from '../services/api';

interface FriendCardProps {
  friend: Friend;
  onMotivate?: () => void;
}

const MOTIVATION_MESSAGES = [
  "Stay on track!",
  "Don't skip today!",
  "You've got this!",
  "Consistency is key!",
];

export const FriendCard: React.FC<FriendCardProps> = ({ friend, onMotivate }) => {
  const [motivating, setMotivating] = useState(false);
  
  const handleMotivate = async () => {
    if (!friend.allow_motivations) {
      Alert.alert('Cannot Motivate', 'This user has disabled motivations.');
      return;
    }
    
    Alert.alert(
      'Send Motivation',
      'Choose a message:',
      [
        ...MOTIVATION_MESSAGES.map((msg) => ({
          text: msg,
          onPress: () => sendMotivation(msg),
        })),
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };
  
  const sendMotivation = async (message: string) => {
    setMotivating(true);
    try {
      await motivationsAPI.send(friend.id, message);
      Alert.alert('Sent!', `Motivation sent to ${friend.display_name}!`);
      onMotivate?.();
    } catch (error: any) {
      const errorMsg = error.response?.data?.detail || 'Failed to send motivation';
      Alert.alert('Error', errorMsg);
    } finally {
      setMotivating(false);
    }
  };
  
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {friend.display_name.charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={styles.nameContainer}>
          <Text style={styles.name}>{friend.display_name}</Text>
          <View style={styles.streakBadge}>
            <Ionicons name="flame" size={14} color={theme.colors.warning} />
            <Text style={styles.streakText}>{friend.current_streak} day streak</Text>
          </View>
        </View>
      </View>
      
      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{friend.weekly_adherence}%</Text>
          <Text style={styles.statLabel}>This Week</Text>
        </View>
        <View style={styles.stat}>
          <Text style={[styles.statValue, friend.missed_this_week > 0 && styles.missedText]}>
            {friend.missed_this_week}
          </Text>
          <Text style={styles.statLabel}>Missed</Text>
        </View>
      </View>
      
      {friend.peptides.length > 0 && (
        <View style={styles.peptides}>
          {friend.peptides.slice(0, 3).map((peptide, index) => (
            <View key={index} style={styles.peptideBadge}>
              <Text style={styles.peptideBadgeText}>{peptide}</Text>
            </View>
          ))}
          {friend.peptides.length > 3 && (
            <Text style={styles.moreText}>+{friend.peptides.length - 3} more</Text>
          )}
        </View>
      )}
      
      <TouchableOpacity
        style={[styles.motivateButton, !friend.allow_motivations && styles.motivateButtonDisabled]}
        onPress={handleMotivate}
        disabled={motivating}
      >
        <Text style={styles.motivateButtonText}>💪 Motivate</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.xl,
    fontWeight: 'bold',
  },
  nameContainer: {
    marginLeft: theme.spacing.md,
    flex: 1,
  },
  name: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: '600',
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  streakText: {
    color: theme.colors.warning,
    fontSize: theme.fontSize.sm,
  },
  stats: {
    flexDirection: 'row',
    marginBottom: theme.spacing.md,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: 'bold',
  },
  missedText: {
    color: theme.colors.error,
  },
  statLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  peptides: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
    marginBottom: theme.spacing.md,
  },
  peptideBadge: {
    backgroundColor: theme.colors.cardElevated,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.borderRadius.sm,
  },
  peptideBadgeText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
  },
  moreText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    alignSelf: 'center',
  },
  motivateButton: {
    backgroundColor: theme.colors.accent,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
  },
  motivateButtonDisabled: {
    opacity: 0.5,
  },
  motivateButtonText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
});
