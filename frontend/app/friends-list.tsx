import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { theme, useTheme } from '../src/utils/theme';
import { userFriendsAPI } from '../src/services/api';
import { useAuthStore } from '../src/store/authStore';

interface FriendItem {
  id: string;
  display_name: string;
  profile_picture?: string | null;
  current_streak: number;
}

export default function FriendsListScreen() {
  const router = useRouter();
  const t = useTheme();
  const params = useLocalSearchParams<{ userId: string; userName: string }>();
  const { user } = useAuthStore();
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isPrivate, setIsPrivate] = useState(false);
  const [count, setCount] = useState(0);

  const userId = params.userId || user?.id || '';
  const userName = params.userName || user?.display_name || 'User';
  const isOwnProfile = userId === user?.id;

  useEffect(() => {
    if (userId) loadFriends();
  }, [userId]);

  const loadFriends = async () => {
    try {
      const data = await userFriendsAPI.getFriends(userId);
      setFriends(data.friends || []);
      setIsPrivate(data.is_private || false);
      setCount(data.count || 0);
    } catch (error) {
      console.error('Failed to load friends:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadFriends();
    setRefreshing(false);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.headerBar}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={t.colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Friends</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={t.colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.headerBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={t.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {isOwnProfile ? 'My Friends' : `${userName}\u0027s Friends`}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      {isPrivate ? (
        <View style={styles.privateContainer}>
          <Ionicons name="lock-closed" size={48} color={t.colors.textMuted} />
          <Text style={styles.privateTitle}>Friends List is Private</Text>
          <Text style={styles.privateSubtext}>
            This user has chosen to keep their friends list private.
          </Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.colors.accent} />
          }
        >
          <Text style={styles.countText}>{count} friends</Text>
          {friends.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="people-outline" size={48} color={t.colors.textMuted} />
              <Text style={styles.emptyText}>No friends yet</Text>
              {isOwnProfile && (
                <TouchableOpacity
                  style={styles.addFriendsBtn}
                  onPress={() => router.push('/social/search')}
                >
                  <Ionicons name="person-add" size={18} color={t.colors.background} />
                  <Text style={styles.addFriendsBtnText}>Find Friends</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            friends.map((friend) => (
              <View key={friend.id} style={styles.friendCard}>
                <View style={styles.friendAvatar}>
                  {friend.profile_picture ? (
                    <Image source={{ uri: friend.profile_picture }} style={styles.friendAvatarImage} />
                  ) : (
                    <Text style={styles.friendAvatarText}>
                      {friend.display_name.charAt(0).toUpperCase()}
                    </Text>
                  )}
                </View>
                <View style={styles.friendInfo}>
                  <Text style={styles.friendName}>{friend.display_name}</Text>
                  <View style={styles.streakRow}>
                    <Ionicons name="flame" size={14} color={t.colors.warning} />
                    <Text style={styles.streakText}>{friend.current_streak} day streak</Text>
                  </View>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: theme.spacing.md,
  },
  countText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginBottom: theme.spacing.md,
  },
  privateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
  },
  privateTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: '600',
    marginTop: theme.spacing.md,
  },
  privateSubtext: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    textAlign: 'center',
    marginTop: theme.spacing.sm,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: theme.spacing.xxl,
  },
  emptyText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.lg,
    marginTop: theme.spacing.md,
  },
  addFriendsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.accent,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm + 2,
    borderRadius: theme.borderRadius.md,
    marginTop: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  addFriendsBtnText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  friendCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  friendAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  friendAvatarImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  friendAvatarText: {
    color: theme.colors.background,
    fontSize: 18,
    fontWeight: 'bold',
  },
  friendInfo: {
    marginLeft: theme.spacing.md,
    flex: 1,
  },
  friendName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: '600',
  },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  streakText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
});
