import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { theme } from '../../src/utils/theme';
import { FriendCard } from '../../src/components/FriendCard';
import { friendsAPI, motivationsAPI } from '../../src/services/api';
import { Friend } from '../../src/types';
import { AnimatedCard } from '../../src/utils/animations';

export default function SocialScreen() {
  const router = useRouter();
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
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.accent} />
        }
      >
        {/* Header Actions */}
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.push('/social/search')}
          >
            <Ionicons name="person-add" size={20} color={theme.colors.accent} />
            <Text style={styles.headerButtonText}>Add Friends</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.push('/social/requests')}
          >
            <Ionicons name="mail" size={20} color={theme.colors.accent} />
            <Text style={styles.headerButtonText}>Requests</Text>
            {pendingRequests > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{pendingRequests}</Text>
              </View>
            )}
          </TouchableOpacity>
          
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => router.push('/social/leaderboard')}
          >
            <Ionicons name="trophy" size={20} color={theme.colors.accent} />
            <Text style={styles.headerButtonText}>Ranks</Text>
          </TouchableOpacity>
        </View>
        
        {/* Motivations Card */}
        <AnimatedCard delay={50}>
          <View style={styles.motivationsCard}>
            <Ionicons name="heart" size={24} color={theme.colors.error} />
            <View style={styles.motivationsInfo}>
              <Text style={styles.motivationsValue}>{motivationsThisWeek}</Text>
              <Text style={styles.motivationsLabel}>motivations received this week</Text>
            </View>
          </View>
        </AnimatedCard>
        
        {/* Friends Feed */}
        <Text style={styles.sectionTitle}>Friend Activity</Text>
        
        {friends.length > 0 ? (
          friends.map((friend, index) => (
            <AnimatedCard key={friend.id} delay={100 + index * 60}>
              <FriendCard friend={friend} onMotivate={loadData} />
            </AnimatedCard>
          ))
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="people-outline" size={48} color={theme.colors.textMuted} />
            <Text style={styles.emptyText}>No friends yet</Text>
            <Text style={styles.emptySubtext}>Add friends to see their activity</Text>
            <TouchableOpacity
              style={styles.addFriendsButton}
              onPress={() => router.push('/social/search')}
            >
              <Text style={styles.addFriendsButtonText}>Find Friends</Text>
            </TouchableOpacity>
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
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: theme.spacing.md,
  },
  headerActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  headerButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.sm,
    gap: theme.spacing.xs,
  },
  headerButtonText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
  },
  badge: {
    backgroundColor: theme.colors.error,
    borderRadius: theme.borderRadius.full,
    paddingHorizontal: 6,
    paddingVertical: 2,
    minWidth: 18,
    alignItems: 'center',
  },
  badgeText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xs,
    fontWeight: 'bold',
  },
  motivationsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  motivationsInfo: {
    flex: 1,
  },
  motivationsValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xxl,
    fontWeight: 'bold',
  },
  motivationsLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: '600',
    marginBottom: theme.spacing.md,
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
  },
  addFriendsButton: {
    backgroundColor: theme.colors.accent,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    marginTop: theme.spacing.md,
  },
  addFriendsButtonText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
});
