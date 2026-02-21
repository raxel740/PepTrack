import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
  Image,
  Platform,
  ActionSheetIOS,
  TextInput,
  Modal,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { theme, useTheme } from '../../src/utils/theme';
import { useAuthStore } from '../../src/store/authStore';
import { authAPI, profilePictureAPI, userFriendsAPI } from '../../src/services/api';
import { AnimatedCard } from '../../src/utils/animations';

function GlassCard({ children, style }: { children: React.ReactNode; style?: any }) {
  return <View style={[styles.glassCard, style]}>{children}</View>;
}

function StatBox({ icon, iconColor, value, label }: { icon: string; iconColor: string; value: number; label: string }) {
  return (
    <View style={styles.statBox}>
      <View style={[styles.statIconBox, { backgroundColor: iconColor + '15' }]}>
        <Ionicons name={icon as any} size={18} color={iconColor} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function PrivacyToggle({ 
  icon, iconColor, label, description, enabled, onToggle 
}: { 
  icon: string; iconColor: string; label: string; description: string; enabled: boolean; onToggle: () => void 
}) {
  const t = useTheme();
  return (
    <TouchableOpacity style={styles.privacyRow} onPress={onToggle} activeOpacity={0.7}>
      <View style={[styles.privacyIcon, { backgroundColor: iconColor + '15' }]}>
        <Ionicons name={icon as any} size={16} color={iconColor} />
      </View>
      <View style={styles.privacyContent}>
        <Text style={styles.privacyLabel}>{label}</Text>
        <Text style={styles.privacyDesc}>{description}</Text>
      </View>
      <View style={[styles.toggleBox, enabled && { backgroundColor: t.colors.accent + '20', borderColor: t.colors.accent + '40' }]}>
        <Ionicons
          name={enabled ? 'checkmark' : 'close'}
          size={14}
          color={enabled ? t.colors.accent : theme.colors.textMuted}
        />
      </View>
    </TouchableOpacity>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const t = useTheme();
  const { user, logout, updateProfile, setUser } = useAuthStore();
  const [refreshing, setRefreshing] = useState(false);
  const [friendCount, setFriendCount] = useState(0);
  const [editingBio, setEditingBio] = useState(false);
  const [bioText, setBioText] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [nameText, setNameText] = useState('');
  const [uploadingPic, setUploadingPic] = useState(false);

  const loadProfile = async () => {
    try {
      const userData = await authAPI.getMe();
      setUser(userData);
      // Load friend count
      if (userData.id) {
        const friendsData = await userFriendsAPI.getFriends(userData.id);
        setFriendCount(friendsData.count || 0);
      }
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
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/auth/login');
        },
      },
    ]);
  };

  const toggleSetting = async (key: string, currentValue: boolean) => {
    try {
      await updateProfile({ [key]: !currentValue } as any);
    } catch {
      Alert.alert('Error', 'Failed to update setting');
    }
  };

  const handleProfilePicture = () => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Cancel', 'Take Photo', 'Choose from Library', ...(user?.profile_picture ? ['Remove Photo'] : [])],
          cancelButtonIndex: 0,
          destructiveButtonIndex: user?.profile_picture ? 3 : undefined,
        },
        (buttonIndex) => {
          if (buttonIndex === 1) pickImage('camera');
          else if (buttonIndex === 2) pickImage('library');
          else if (buttonIndex === 3) removeProfilePicture();
        }
      );
    } else {
      Alert.alert('Profile Picture', 'Choose an option', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Take Photo', onPress: () => pickImage('camera') },
        { text: 'Choose from Library', onPress: () => pickImage('library') },
        ...(user?.profile_picture ? [{ text: 'Remove Photo', style: 'destructive' as const, onPress: removeProfilePicture }] : []),
      ]);
    }
  };

  const pickImage = async (source: 'camera' | 'library') => {
    try {
      let result;
      if (source === 'camera') {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission needed', 'Camera access is required to take photos.');
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.5,
          base64: true,
        });
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission needed', 'Photo library access is required.');
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.5,
          base64: true,
        });
      }

      if (!result.canceled && result.assets[0].base64) {
        setUploadingPic(true);
        const base64Image = `data:image/jpeg;base64,${result.assets[0].base64}`;
        const updatedUser = await profilePictureAPI.update(base64Image);
        setUser(updatedUser);
        setUploadingPic(false);
      }
    } catch (error) {
      console.error('Image pick failed:', error);
      setUploadingPic(false);
      Alert.alert('Error', 'Failed to update profile picture');
    }
  };

  const removeProfilePicture = async () => {
    try {
      await profilePictureAPI.remove();
      if (user) setUser({ ...user, profile_picture: null });
    } catch {
      Alert.alert('Error', 'Failed to remove picture');
    }
  };

  const handleSaveBio = async () => {
    try {
      await updateProfile({ bio: bioText } as any);
      setEditingBio(false);
    } catch {
      Alert.alert('Error', 'Failed to update bio');
    }
  };

  const handleSaveName = async () => {
    if (!nameText.trim()) return;
    try {
      await updateProfile({ display_name: nameText.trim() } as any);
      setEditingName(false);
    } catch {
      Alert.alert('Error', 'Failed to update name');
    }
  };

  if (!user) return null;

  const memberSince = new Date(user.created_at).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.colors.accent} />
        }
      >
        {/* Profile Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handleProfilePicture} style={styles.avatarContainer}>
            {user.profile_picture ? (
              <Image source={{ uri: user.profile_picture }} style={styles.avatarImage} />
            ) : (
              <View style={[styles.avatar, { backgroundColor: t.colors.accent }]}>
                <Text style={styles.avatarText}>
                  {user.display_name.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
            <View style={styles.cameraIcon}>
              <Ionicons name="camera" size={14} color={theme.colors.text} />
            </View>
            {uploadingPic && (
              <View style={styles.uploadOverlay}>
                <Text style={styles.uploadText}>...</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity onPress={() => { setNameText(user.display_name); setEditingName(true); }}>
            <Text style={styles.name}>{user.display_name}</Text>
          </TouchableOpacity>
          <Text style={styles.email}>{user.email}</Text>

          {/* Bio */}
          <TouchableOpacity
            style={styles.bioContainer}
            onPress={() => { setBioText(user.bio || ''); setEditingBio(true); }}
          >
            <Text style={user.bio ? styles.bio : styles.bioPlaceholder}>
              {user.bio || 'Tap to add a bio...'}
            </Text>
          </TouchableOpacity>

          <Text style={styles.memberSince}>
            <Ionicons name="calendar-outline" size={12} color={theme.colors.textMuted} /> Member since {memberSince}
          </Text>
        </View>

        {/* Social Stats Row */}
        <AnimatedCard delay={100}>
          <View style={styles.socialRow}>
            <TouchableOpacity
              style={styles.socialStat}
              onPress={() => router.push({ pathname: '/friends-list', params: { userId: user.id, userName: user.display_name } })}
            >
              <Text style={styles.socialStatValue}>{friendCount}</Text>
              <Text style={styles.socialStatLabel}>Friends</Text>
            </TouchableOpacity>
            <View style={styles.socialDivider} />
            <View style={styles.socialStat}>
              <Text style={styles.socialStatValue}>{user.total_doses_logged}</Text>
              <Text style={styles.socialStatLabel}>Doses</Text>
            </View>
            <View style={styles.socialDivider} />
            <View style={styles.socialStat}>
              <Text style={styles.socialStatValue}>{user.total_days_tracked}</Text>
              <Text style={styles.socialStatLabel}>Days</Text>
            </View>
          </View>
        </AnimatedCard>

        {/* Streak Stats */}
        <AnimatedCard delay={200}>
          <View style={styles.statsCard}>
            <View style={styles.statBox}>
              <Ionicons name="flame" size={24} color={theme.colors.warning} />
              <Text style={styles.statValue}>{user.current_streak}</Text>
              <Text style={styles.statLabel}>Current Streak</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Ionicons name="trophy" size={24} color={t.colors.accent} />
              <Text style={styles.statValue}>{user.longest_streak}</Text>
              <Text style={styles.statLabel}>Best Streak</Text>
            </View>
          </View>
        </AnimatedCard>

        {/* Privacy Settings */}
        <Text style={styles.sectionTitle}>Privacy</Text>
        <View style={styles.settingsCard}>
          <TouchableOpacity
            style={styles.settingItem}
            onPress={() => toggleSetting('friends_list_public', user.friends_list_public)}
          >
            <View style={styles.settingInfo}>
              <Ionicons name="people" size={20} color={theme.colors.accent} />
              <View>
                <Text style={styles.settingLabel}>Public Friends List</Text>
                <Text style={styles.settingDesc}>Anyone can see your friends</Text>
              </View>
            </View>
            <Ionicons
              name={user.friends_list_public ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={user.friends_list_public ? theme.colors.success : theme.colors.textMuted}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.settingItem}
            onPress={() => toggleSetting('show_peptides_to_friends', user.show_peptides_to_friends)}
          >
            <View style={styles.settingInfo}>
              <Ionicons name="flask" size={20} color={theme.colors.accent} />
              <View>
                <Text style={styles.settingLabel}>Show Peptides to Friends</Text>
                <Text style={styles.settingDesc}>Friends can see your peptide protocols</Text>
              </View>
            </View>
            <Ionicons
              name={user.show_peptides_to_friends ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={user.show_peptides_to_friends ? theme.colors.success : theme.colors.textMuted}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.settingItem}
            onPress={() => toggleSetting('appear_on_leaderboards', user.appear_on_leaderboards)}
          >
            <View style={styles.settingInfo}>
              <Ionicons name="trophy" size={20} color={theme.colors.warning} />
              <View>
                <Text style={styles.settingLabel}>Appear on Leaderboards</Text>
                <Text style={styles.settingDesc}>Show in friends leaderboard</Text>
              </View>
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
              <View>
                <Text style={styles.settingLabel}>Allow Motivations</Text>
                <Text style={styles.settingDesc}>Friends can send you nudges</Text>
              </View>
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
              <Text style={styles.settingLabel}>Settings</Text>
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

        <View style={{ height: 32 }} />
      </ScrollView>

      {/* Edit Bio Modal */}
      <Modal visible={editingBio} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setEditingBio(false)}>
                <Text style={styles.modalCancel}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Edit Bio</Text>
              <TouchableOpacity onPress={handleSaveBio}>
                <Text style={styles.modalSave}>Save</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.bioInput}
              multiline
              placeholder="Tell others about yourself..."
              placeholderTextColor={theme.colors.textMuted}
              value={bioText}
              onChangeText={setBioText}
              maxLength={160}
              autoFocus
            />
            <Text style={styles.charCount}>{bioText.length}/160</Text>
          </View>
        </View>
      </Modal>

      {/* Edit Name Modal */}
      <Modal visible={editingName} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setEditingName(false)}>
                <Text style={styles.modalCancel}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Edit Name</Text>
              <TouchableOpacity onPress={handleSaveName}>
                <Text style={styles.modalSave}>Save</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.nameInput}
              placeholder="Display name"
              placeholderTextColor={theme.colors.textMuted}
              value={nameText}
              onChangeText={setNameText}
              maxLength={30}
              autoFocus
            />
          </View>
        </View>
      </Modal>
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
    marginBottom: theme.spacing.md,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: theme.spacing.md,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: theme.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: 96,
    height: 96,
    borderRadius: 48,
  },
  avatarText: {
    color: theme.colors.background,
    fontSize: 36,
    fontWeight: 'bold',
  },
  cameraIcon: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: theme.colors.cardElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: theme.colors.background,
  },
  uploadOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 48,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadText: {
    color: theme.colors.text,
    fontSize: 20,
  },
  name: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xxl,
    fontWeight: 'bold',
  },
  email: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    marginTop: 2,
  },
  bioContainer: {
    marginTop: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
  },
  bio: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    textAlign: 'center',
    lineHeight: 20,
  },
  bioPlaceholder: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.md,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  memberSince: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.sm,
  },
  socialRow: {
    flexDirection: 'row',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  socialStat: {
    flex: 1,
    alignItems: 'center',
  },
  socialStatValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xxl,
    fontWeight: 'bold',
  },
  socialStatLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: 2,
  },
  socialDivider: {
    width: 1,
    backgroundColor: theme.colors.border,
  },
  statsCard: {
    flexDirection: 'row',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xxl,
    fontWeight: 'bold',
  },
  statLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    textAlign: 'center',
  },
  statDivider: {
    width: 1,
    backgroundColor: theme.colors.border,
    marginHorizontal: theme.spacing.md,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
    marginBottom: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  settingsCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    overflow: 'hidden',
    marginBottom: theme.spacing.sm,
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
    flex: 1,
  },
  settingLabel: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
  },
  settingDesc: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: 1,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: theme.colors.card,
    borderTopLeftRadius: theme.borderRadius.xl,
    borderTopRightRadius: theme.borderRadius.xl,
    padding: theme.spacing.lg,
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
  },
  modalTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: '600',
  },
  modalCancel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
  },
  modalSave: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  bioInput: {
    backgroundColor: theme.colors.background,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  nameInput: {
    backgroundColor: theme.colors.background,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
  },
  charCount: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.sm,
    textAlign: 'right',
    marginTop: theme.spacing.xs,
  },
});
