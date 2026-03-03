import React, { useState, useEffect, useCallback } from 'react';
import { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { theme, useTheme } from '../../src/utils/theme';
import { FriendCard } from '../../src/components/FriendCard';
import { friendsAPI, motivationsAPI } from '../../src/services/api';
import { Friend } from '../../src/types';
import { AnimatedCard } from '../../src/utils/animations';

function ActionButton({ 
  icon, 
  label, 
  badge, 
  onPress,
  accent
}: { 
  icon: string; 
  label: string; 
  badge?: number; 
  onPress: () => void;
  accent: string;
}) {
  const t = useTheme();
  const styles = useMemo(() => makeSocialStyles(t.colors), [t]);
  return (
    <TouchableOpacity style={styles.actionBtn} onPress={onPress} activeOpacity={0.7}>
      <View style={[styles.actionIconBox, { backgroundColor: accent + '15' }]}>
        <Ionicons name={icon as any} size={18} color={accent} />
      </View>
      <Text style={styles.actionLabel}>{label}</Text>
      {badge && badge > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

export default function SocialScreen() {
  const router = useRouter();
  const t = useTheme();
  const styles = useMemo(() => makeSocialStyles(t.colors), [t]);
  const [refreshing, setRefreshing] = useState(false);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [pendingRequests, setPendingRequests] = useState(0);
  const [motivationsThisWeek, setMotivationsThisWeek] = useState(0);
  
  const loadData = async () => {
    try {
      const [friendsData, requestsData, motivationsData] = await Promise.all([
        friendsAPI.getAll(),
        friendsAPI.getRequests(),
        motivationsAPI.getReceived(),
      ]);
      setFriends(friendsData);
      setPendingRequests(requestsData.length);
      setMotivationsThisWeek(motivationsData.count_this_week);
    } catch (error) {
      console.error('Failed to load social data:', error);
    }
  };
  
  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );
  
  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };
  
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: t.colors.background }]} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.colors.accent} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Quick Actions */}
        <View style={styles.actionsRow}>
          <ActionButton 
            icon="person-add" 
            label="Add" 
            onPress={() => router.push('/social/search')} 
            accent={t.colors.accent}
          />
          <ActionButton 
            icon="mail" 
            label="Requests" 
            badge={pendingRequests}
            onPress={() => router.push('/social/requests')} 
            accent={t.colors.warning}
          />
          <ActionButton 
            icon="trophy" 
            label="Ranks" 
            onPress={() => router.push('/social/leaderboard')} 
            accent={t.colors.success}
          />
        </View>

        {/* Motivations Card */}
        <AnimatedCard delay={50}>
          <View style={styles.motivationsCard}>
            <View style={[styles.motivationIconBox, { backgroundColor: t.colors.error + '15' }]}>
              <Ionicons name="heart" size={22} color={t.colors.error} />
            </View>
            <View style={styles.motivationsContent}>
              <Text style={[styles.motivationsValue, { color: t.colors.error }]}>{motivationsThisWeek}</Text>
              <Text style={styles.motivationsLabel}>motivations this week</Text>
            </View>
            <View style={styles.motivationsTrend}>
              <Ionicons name="trending-up" size={16} color={t.colors.success} />
            </View>
          </View>
        </AnimatedCard>
        
        {/* Section Header */}
        <View style={styles.sectionHeader}>
          <View style={[styles.sectionIcon, { backgroundColor: t.colors.accent + '15' }]}>
            <Ionicons name="pulse" size={12} color={t.colors.accent} />
          </View>
          <Text style={styles.sectionTitle}>FRIEND ACTIVITY</Text>
          <Text style={styles.sectionCount}>{friends.length}</Text>
        </View>
        
        {friends.length > 0 ? (
          friends.map((friend, index) => (
            <AnimatedCard key={friend.id} delay={100 + index * 60}>
              <FriendCard friend={friend} onMotivate={loadData} />
            </AnimatedCard>
          ))
        ) : (
          <View style={styles.emptyState}>
            <View style={[styles.emptyIconBox, { backgroundColor: t.colors.accent + '10' }]}>
              <Ionicons name="people-outline" size={40} color={t.colors.accent} />
            </View>
            <Text style={styles.emptyTitle}>No Friends Yet</Text>
            <Text style={styles.emptySubtitle}>Connect with others to stay motivated</Text>
            <TouchableOpacity
              style={[styles.emptyButton, { backgroundColor: t.colors.accent }]}
              onPress={() => router.push('/social/search')}
              activeOpacity={0.8}
            >
              <Ionicons name="search" size={16} color="#000" />
              <Text style={styles.emptyButtonText}>Find Friends</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const makeSocialStyles = (c: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: c.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },

  // Actions Row
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: c.cardElevated,
    borderWidth: 1,
    borderColor: c.border,
    padding: 12,
    borderRadius: 4,
  },
  actionIconBox: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 4,
  },
  actionLabel: {
    color: c.text,
    fontSize: 12,
    fontWeight: '600',
  },
  badge: {
    backgroundColor: c.error,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    minWidth: 18,
    alignItems: 'center',
  },
  badgeText: {
    color: c.text,
    fontSize: 10,
    fontWeight: '700',
  },

  // Motivations Card
  motivationsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: c.glass,
    borderWidth: 1,
    borderColor: c.glassBorder,
    padding: 16,
    marginBottom: 20,
    borderRadius: 14,
    gap: 14,
  },
  motivationIconBox: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  motivationsContent: {
    flex: 1,
  },
  motivationsValue: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  motivationsLabel: {
    color: c.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  motivationsTrend: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.glass,
    borderWidth: 1,
    borderColor: c.glassBorder,
    borderRadius: 14,
  },

  // Section Header
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  sectionIcon: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  sectionTitle: {
    color: c.textSecondary,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    flex: 1,
  },
  sectionCount: {
    color: c.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  emptyIconBox: {
    width: 88,
    height: 88,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    marginBottom: 16,
  },
  emptyTitle: {
    color: c.text,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  emptySubtitle: {
    color: c.textSecondary,
    fontSize: 13,
    marginTop: 6,
  },
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    marginTop: 20,
    borderRadius: 14,
  },
  emptyButtonText: {
    color: '#000',
    fontSize: 14,
    fontWeight: '700',
  },
});
