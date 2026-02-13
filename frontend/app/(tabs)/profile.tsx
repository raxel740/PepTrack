import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { theme } from '../../src/utils/theme';
import { useAuthStore } from '../../src/store/authStore';
import { authAPI } from '../../src/services/api';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout, updateProfile, setUser } = useAuthStore();
  const [refreshing, setRefreshing] = useState(false);
  
  const loadProfile = async () => {
    try {
      const userData = await authAPI.getMe();
      setUser(userData);
    } catch (error) {
      console.error('Failed to load profile:', error);
    }
  };
  
  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [])
  );
  
  const onRefresh = async () => {
    setRefreshing(true);
    await loadProfile();
    setRefreshing(false);
  };
  
  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/auth/login');
          },
        },
      ]
    );
  };
  
  const toggleSetting = async (key: string, currentValue: boolean) => {
    try {
      await updateProfile({ [key]: !currentValue });
    } catch (error) {
      Alert.alert('Error', 'Failed to update setting');
    }
  };
  
  if (!user) return null;
  
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.accent} />
        }
      >
        {/* Profile Header */}
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {user.display_name.charAt(0).toUpperCase()}
            </Text>
          </View>
          <Text style={styles.name}>{user.display_name}</Text>
          <Text style={styles.email}>{user.email}</Text>
          {user.bio && <Text style={styles.bio}>{user.bio}</Text>}
        </View>
        
        {/* Stats */}
        <View style={styles.statsCard}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{user.total_doses_logged}</Text>
            <Text style={styles.statLabel}>Total Doses</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statValue}>{user.current_streak}</Text>
            <Text style={styles.statLabel}>Current Streak</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statValue}>{user.longest_streak}</Text>
            <Text style={styles.statLabel}>Best Streak</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statValue}>{user.total_days_tracked}</Text>
            <Text style={styles.statLabel}>Days Tracked</Text>
          </View>
        </View>
        
        {/* Privacy Settings */}
        <Text style={styles.sectionTitle}>Privacy Settings</Text>
        <View style={styles.settingsCard}>
          <TouchableOpacity
            style={styles.settingItem}
            onPress={() => toggleSetting('show_peptides_to_friends', user.show_peptides_to_friends)}
          >
            <View style={styles.settingInfo}>
              <Ionicons name="flask" size={20} color={theme.colors.accent} />
              <Text style={styles.settingLabel}>Show Peptides to Friends</Text>
            </View>
            <Ionicons
              name={user.show_peptides_to_friends ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={user.show_peptides_to_friends ? theme.colors.success : theme.colors.textMuted}
            />
          </TouchableOpacity>
          
          <TouchableOpacity
            style={styles.settingItem}
            onPress={() => toggleSetting('show_only_streak_data', user.show_only_streak_data)}
          >
            <View style={styles.settingInfo}>
              <Ionicons name="flame" size={20} color={theme.colors.warning} />
              <Text style={styles.settingLabel}>Show Only Streak Data</Text>
            </View>
            <Ionicons
              name={user.show_only_streak_data ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={user.show_only_streak_data ? theme.colors.success : theme.colors.textMuted}
            />
          </TouchableOpacity>
          
          <TouchableOpacity
            style={styles.settingItem}
            onPress={() => toggleSetting('appear_on_leaderboards', user.appear_on_leaderboards)}
          >
            <View style={styles.settingInfo}>
              <Ionicons name="trophy" size={20} color={theme.colors.warning} />
              <Text style={styles.settingLabel}>Appear on Leaderboards</Text>
            </View>
            <Ionicons
              name={user.appear_on_leaderboards ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={user.appear_on_leaderboards ? theme.colors.success : theme.colors.textMuted}
            />
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[styles.settingItem, styles.settingItemLast]}
            onPress={() => toggleSetting('allow_motivations', user.allow_motivations)}
          >
            <View style={styles.settingInfo}>
              <Ionicons name="heart" size={20} color={theme.colors.error} />
              <Text style={styles.settingLabel}>Allow Motivations</Text>
            </View>
            <Ionicons
              name={user.allow_motivations ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={user.allow_motivations ? theme.colors.success : theme.colors.textMuted}
            />
          </TouchableOpacity>
        </View>
        
        {/* Account Actions */}
        <Text style={styles.sectionTitle}>Account</Text>
        <View style={styles.settingsCard}>
          <TouchableOpacity style={styles.settingItem} onPress={() => router.push('/resources')}>
            <View style={styles.settingInfo}>
              <Ionicons name="school" size={20} color={theme.colors.success} />
              <Text style={styles.settingLabel}>Peptide Safety Guide</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.settingItem} onPress={() => router.push('/settings')}>
            <View style={styles.settingInfo}>
              <Ionicons name="settings" size={20} color={theme.colors.accent} />
              <Text style={styles.settingLabel}>Settings & Preferences</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>
          
          <TouchableOpacity style={[styles.settingItem, styles.settingItemLast]} onPress={handleLogout}>
            <View style={styles.settingInfo}>
              <Ionicons name="log-out" size={20} color={theme.colors.error} />
              <Text style={[styles.settingLabel, { color: theme.colors.error }]}>Logout</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>
        </View>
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
  header: {
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.md,
  },
  avatarText: {
    color: theme.colors.background,
    fontSize: 32,
    fontWeight: 'bold',
  },
  name: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xxl,
    fontWeight: 'bold',
  },
  email: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    marginTop: theme.spacing.xs,
  },
  bio: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    marginTop: theme.spacing.sm,
    textAlign: 'center',
  },
  statsCard: {
    flexDirection: 'row',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.lg,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.xl,
    fontWeight: 'bold',
  },
  statLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: 2,
    textAlign: 'center',
  },
  statDivider: {
    width: 1,
    backgroundColor: theme.colors.border,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
    marginBottom: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  settingsCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    overflow: 'hidden',
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  settingItemLast: {
    borderBottomWidth: 0,
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  settingLabel: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
  },
});
