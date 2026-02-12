import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../src/utils/theme';
import { leaderboardAPI } from '../../src/services/api';
import { LeaderboardEntry } from '../../src/types';

type LeaderboardType = 'streak' | 'adherence';

export default function LeaderboardScreen() {
  const [selectedType, setSelectedType] = useState<LeaderboardType>('streak');
  const [streakLeaderboard, setStreakLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [adherenceLeaderboard, setAdherenceLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  useEffect(() => {
    loadLeaderboard();
  }, []);
  
  const loadLeaderboard = async () => {
    try {
      const data = await leaderboardAPI.get();
      setStreakLeaderboard(data.streak_leaderboard);
      setAdherenceLeaderboard(data.adherence_leaderboard);
    } catch (error) {
      console.error('Failed to load leaderboard:', error);
    } finally {
      setLoading(false);
    }
  };
  
  const onRefresh = async () => {
    setRefreshing(true);
    await loadLeaderboard();
    setRefreshing(false);
  };
  
  const currentLeaderboard = selectedType === 'streak' ? streakLeaderboard : adherenceLeaderboard;
  
  const getMedalColor = (rank: number) => {
    switch (rank) {
      case 1: return '#FFD700'; // Gold
      case 2: return '#C0C0C0'; // Silver
      case 3: return '#CD7F32'; // Bronze
      default: return theme.colors.textMuted;
    }
  };
  
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.accent} />
      </View>
    );
  }
  
  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {/* Type Toggle */}
      <View style={styles.toggleContainer}>
        <TouchableOpacity
          style={[styles.toggleButton, selectedType === 'streak' && styles.toggleButtonActive]}
          onPress={() => setSelectedType('streak')}
        >
          <Ionicons
            name="flame"
            size={18}
            color={selectedType === 'streak' ? theme.colors.background : theme.colors.textSecondary}
          />
          <Text style={[styles.toggleText, selectedType === 'streak' && styles.toggleTextActive]}>
            Streak
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleButton, selectedType === 'adherence' && styles.toggleButtonActive]}
          onPress={() => setSelectedType('adherence')}
        >
          <Ionicons
            name="checkmark-circle"
            size={18}
            color={selectedType === 'adherence' ? theme.colors.background : theme.colors.textSecondary}
          />
          <Text style={[styles.toggleText, selectedType === 'adherence' && styles.toggleTextActive]}>
            Adherence
          </Text>
        </TouchableOpacity>
      </View>
      
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.accent} />
        }
      >
        {currentLeaderboard.length > 0 ? (
          currentLeaderboard.map((entry, index) => {
            const rank = index + 1;
            const isTopThree = rank <= 3;
            
            return (
              <View
                key={entry.id}
                style={[
                  styles.entryCard,
                  entry.is_current_user && styles.currentUserCard,
                ]}
              >
                <View style={[styles.rankBadge, isTopThree && { backgroundColor: getMedalColor(rank) }]}>
                  {isTopThree ? (
                    <Ionicons name="trophy" size={16} color={theme.colors.background} />
                  ) : (
                    <Text style={styles.rankText}>{rank}</Text>
                  )}
                </View>
                
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {entry.display_name.charAt(0).toUpperCase()}
                  </Text>
                </View>
                
                <View style={styles.entryInfo}>
                  <Text style={[styles.userName, entry.is_current_user && styles.currentUserText]}>
                    {entry.display_name}
                    {entry.is_current_user && ' (You)'}
                  </Text>
                </View>
                
                <View style={styles.valueContainer}>
                  {selectedType === 'streak' ? (
                    <>
                      <Ionicons name="flame" size={16} color={theme.colors.warning} />
                      <Text style={styles.valueText}>{entry.current_streak}</Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.valueText}>{entry.weekly_adherence}%</Text>
                    </>
                  )}
                </View>
              </View>
            );
          })
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="trophy-outline" size={48} color={theme.colors.textMuted} />
            <Text style={styles.emptyText}>No leaderboard data</Text>
            <Text style={styles.emptySubtext}>Add friends and start tracking to compete!</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: theme.colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  toggleContainer: {
    flexDirection: 'row',
    margin: theme.spacing.md,
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: 4,
  },
  toggleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.sm,
    gap: theme.spacing.xs,
  },
  toggleButtonActive: {
    backgroundColor: theme.colors.accent,
  },
  toggleText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  toggleTextActive: {
    color: theme.colors.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: theme.spacing.md,
    paddingTop: 0,
  },
  entryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  currentUserCard: {
    borderWidth: 1,
    borderColor: theme.colors.accent,
  },
  rankBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.colors.cardElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: 'bold',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: theme.spacing.md,
  },
  avatarText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.md,
    fontWeight: 'bold',
  },
  entryInfo: {
    flex: 1,
    marginLeft: theme.spacing.md,
  },
  userName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  currentUserText: {
    color: theme.colors.accent,
  },
  valueContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  valueText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: 'bold',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.xxl,
  },
  emptyText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    marginTop: theme.spacing.md,
  },
  emptySubtext: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    marginTop: theme.spacing.xs,
    textAlign: 'center',
  },
});
