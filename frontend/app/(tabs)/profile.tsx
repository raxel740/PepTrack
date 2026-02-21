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
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Header - Enhanced */}
        <View style={styles.profileHeader}>
          <TouchableOpacity onPress={handleProfilePicture} style={styles.avatarContainer} activeOpacity={0.8}>
            {user.profile_picture ? (
              <Image source={{ uri: user.profile_picture }} style={styles.avatarImage} />
            ) : (
              <View style={[styles.avatar, { backgroundColor: t.colors.accent + '20' }]}>
                <Text style={[styles.avatarText, { color: t.colors.accent }]}>
                  {user.display_name.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
            <View style={[styles.cameraBtn, { backgroundColor: t.colors.accent }]}>
              <Ionicons name="camera" size={12} color="#000" />
            </View>
            {uploadingPic && (
              <View style={styles.uploadOverlay}>
                <Text style={styles.uploadText}>...</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity onPress={() => { setNameText(user.display_name); setEditingName(true); }} activeOpacity={0.7}>
            <Text style={styles.userName}>{user.display_name}</Text>
          </TouchableOpacity>
          <Text style={styles.userEmail}>{user.email}</Text>

          {/* Bio */}
          <TouchableOpacity
            style={styles.bioBox}
            onPress={() => { setBioText(user.bio || ''); setEditingBio(true); }}
            activeOpacity={0.7}
          >
            <Text style={user.bio ? styles.bioText : styles.bioPlaceholder}>
              {user.bio || 'Tap to add a bio...'}
            </Text>
          </TouchableOpacity>

          <View style={styles.memberBadge}>
            <Ionicons name="calendar-outline" size={11} color={theme.colors.textMuted} />
            <Text style={styles.memberText}>Member since {memberSince}</Text>
          </View>
        </View>

        {/* Stats Grid */}
        <AnimatedCard delay={100}>
          <GlassCard style={styles.statsGrid}>
            <TouchableOpacity
              style={styles.statItem}
              onPress={() => router.push({ pathname: '/friends-list', params: { userId: user.id, userName: user.display_name } })}
              activeOpacity={0.7}
            >
              <Text style={[styles.statNumber, { color: t.colors.accent }]}>{friendCount}</Text>
              <Text style={styles.statTitle}>Friends</Text>
            </TouchableOpacity>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { color: theme.colors.success }]}>{user.total_doses_logged}</Text>
              <Text style={styles.statTitle}>Doses</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { color: theme.colors.warning }]}>{user.total_days_tracked}</Text>
              <Text style={styles.statTitle}>Days</Text>
            </View>
          </GlassCard>
        </AnimatedCard>

        {/* Streaks Card */}
        <AnimatedCard delay={200}>
          <GlassCard style={styles.streakCard}>
            <StatBox icon="flame" iconColor={theme.colors.warning} value={user.current_streak} label="Current Streak" />
            <View style={styles.streakDivider} />
            <StatBox icon="trophy" iconColor={t.colors.accent} value={user.longest_streak} label="Best Streak" />
          </GlassCard>
        </AnimatedCard>

        {/* Privacy Section */}
        <View style={styles.sectionHeader}>
          <View style={[styles.sectionIcon, { backgroundColor: t.colors.accent + '15' }]}>
            <Ionicons name="shield-checkmark" size={12} color={t.colors.accent} />
          </View>
          <Text style={styles.sectionTitle}>PRIVACY CONTROLS</Text>
        </View>
        
        <GlassCard>
          <PrivacyToggle
            icon="people"
            iconColor={t.colors.accent}
            label="Public Friends List"
            description="Anyone can see your friends"
            enabled={user.friends_list_public}
            onToggle={() => toggleSetting('friends_list_public', user.friends_list_public)}
          />
          <PrivacyToggle
            icon="flask"
            iconColor={theme.colors.success}
            label="Show Peptides"
            description="Friends see your protocols"
            enabled={user.show_peptides_to_friends}
            onToggle={() => toggleSetting('show_peptides_to_friends', user.show_peptides_to_friends)}
          />
          <PrivacyToggle
            icon="trophy"
            iconColor={theme.colors.warning}
            label="Leaderboards"
            description="Appear in friend rankings"
            enabled={user.appear_on_leaderboards}
            onToggle={() => toggleSetting('appear_on_leaderboards', user.appear_on_leaderboards)}
          />
          <PrivacyToggle
            icon="heart"
            iconColor={theme.colors.error}
            label="Allow Motivations"
            description="Friends can send nudges"
            enabled={user.allow_motivations}
            onToggle={() => toggleSetting('allow_motivations', user.allow_motivations)}
          />
        </GlassCard>

        {/* Account Section */}
        <View style={styles.sectionHeader}>
          <View style={[styles.sectionIcon, { backgroundColor: theme.colors.textSecondary + '15' }]}>
            <Ionicons name="person" size={12} color={theme.colors.textSecondary} />
          </View>
          <Text style={styles.sectionTitle}>ACCOUNT</Text>
        </View>

        <GlassCard>
          <TouchableOpacity style={styles.menuRow} onPress={() => router.push('/resources')} activeOpacity={0.7}>
            <View style={[styles.menuIcon, { backgroundColor: theme.colors.success + '15' }]}>
              <Ionicons name="school" size={16} color={theme.colors.success} />
            </View>
            <Text style={styles.menuLabel}>Peptide Safety Guide</Text>
            <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuRow} onPress={() => router.push('/settings')} activeOpacity={0.7}>
            <View style={[styles.menuIcon, { backgroundColor: t.colors.accent + '15' }]}>
              <Ionicons name="settings" size={16} color={t.colors.accent} />
            </View>
            <Text style={styles.menuLabel}>Settings</Text>
            <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={[styles.menuRow, styles.menuRowLast]} onPress={handleLogout} activeOpacity={0.7}>
            <View style={[styles.menuIcon, { backgroundColor: theme.colors.error + '15' }]}>
              <Ionicons name="log-out" size={16} color={theme.colors.error} />
            </View>
            <Text style={[styles.menuLabel, { color: theme.colors.error }]}>Logout</Text>
            <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
          </TouchableOpacity>
        </GlassCard>

        <View style={{ height: 32 }} />
      </ScrollView>

      {/* Edit Bio Modal - Enhanced */}
      <Modal visible={editingBio} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setEditingBio(false)}>
                <Text style={styles.modalCancel}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Edit Bio</Text>
              <TouchableOpacity onPress={handleSaveBio}>
                <Text style={[styles.modalSave, { color: t.colors.accent }]}>Save</Text>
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

      {/* Edit Name Modal - Enhanced */}
      <Modal visible={editingName} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setEditingName(false)}>
                <Text style={styles.modalCancel}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Edit Name</Text>
              <TouchableOpacity onPress={handleSaveName}>
                <Text style={[styles.modalSave, { color: t.colors.accent }]}>Save</Text>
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
