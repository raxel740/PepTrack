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
    <SafeAreaView style={[styles.container, { backgroundColor: t.colors.background }]} edges={['top']}>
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

        {/* Tracking Section */}
        <View style={styles.sectionHeader}>
          <View style={[styles.sectionIcon, { backgroundColor: theme.colors.warning + '15' }]}>
            <Ionicons name="pulse" size={12} color={theme.colors.warning} />
          </View>
          <Text style={styles.sectionTitle}>TRACKING</Text>
        </View>

        <GlassCard>
          <TouchableOpacity style={styles.menuRow} onPress={() => router.push('/side-effects' as any)} activeOpacity={0.7} data-testid="nav-side-effects">
            <View style={[styles.menuIcon, { backgroundColor: theme.colors.error + '15' }]}>
              <Ionicons name="warning" size={16} color={theme.colors.error} />
            </View>
            <Text style={styles.menuLabel}>Side Effects</Text>
            <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuRow} onPress={() => router.push('/bloodwork' as any)} activeOpacity={0.7} data-testid="nav-bloodwork">
            <View style={[styles.menuIcon, { backgroundColor: '#E91E63' + '15' }]}>
              <Ionicons name="flask" size={16} color="#E91E63" />
            </View>
            <Text style={styles.menuLabel}>Blood Work</Text>
            <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.menuRow} onPress={() => router.push('/injection-sites' as any)} activeOpacity={0.7} data-testid="nav-injection-sites">
            <View style={[styles.menuIcon, { backgroundColor: '#2196F3' + '15' }]}>
              <Ionicons name="locate" size={16} color="#2196F3" />
            </View>
            <Text style={styles.menuLabel}>Injection Sites</Text>
            <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity style={[styles.menuRow, styles.menuRowLast]} onPress={() => router.push('/progress-photos' as any)} activeOpacity={0.7} data-testid="nav-progress-photos">
            <View style={[styles.menuIcon, { backgroundColor: '#9C27B0' + '15' }]}>
              <Ionicons name="camera" size={16} color="#9C27B0" />
            </View>
            <Text style={styles.menuLabel}>Progress Photos</Text>
            <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
          </TouchableOpacity>
        </GlassCard>

        {/* Insights Card */}
        <TouchableOpacity
          style={styles.insightsCard}
          onPress={() => router.push('/insights' as any)}
          activeOpacity={0.7}
          data-testid="nav-insights"
        >
          <View style={styles.insightsRow}>
            <View style={[styles.menuIcon, { backgroundColor: t.colors.accent + '15' }]}>
              <Ionicons name="sparkles" size={18} color={t.colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.insightsTitle}>Insights</Text>
              <Text style={styles.insightsSubtitle}>Personalized analysis of your protocol</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
          </View>
        </TouchableOpacity>

        {/* Account Section */}
        <View style={styles.sectionHeader}>
          <View style={[styles.sectionIcon, { backgroundColor: theme.colors.textSecondary + '15' }]}>
            <Ionicons name="person" size={12} color={theme.colors.textSecondary} />
          </View>
          <Text style={styles.sectionTitle}>ACCOUNT</Text>
        </View>

        <GlassCard>
          <TouchableOpacity style={styles.menuRow} onPress={() => router.push('/export-reports' as any)} activeOpacity={0.7}>
            <View style={[styles.menuIcon, { backgroundColor: theme.colors.info + '15' }]}>
              <Ionicons name="share" size={16} color={theme.colors.info} />
            </View>
            <Text style={styles.menuLabel}>Export Reports</Text>
            <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
          </TouchableOpacity>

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
    padding: 16,
  },
  
  // Profile Header - Enhanced
  profileHeader: {
    alignItems: 'center',
    marginBottom: 20,
    paddingTop: 8,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 14,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: 88,
    height: 88,
    borderRadius: 44,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: '700',
  },
  cameraBtn: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 28,
    height: 28,
    borderRadius: 14,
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
    borderRadius: 44,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadText: {
    color: theme.colors.text,
    fontSize: 20,
  },
  userName: {
    color: theme.colors.text,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  userEmail: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    marginTop: 4,
  },
  bioBox: {
    marginTop: 12,
    paddingHorizontal: 32,
    paddingVertical: 8,
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 12,
  },
  bioText: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  bioPlaceholder: {
    color: theme.colors.textMuted,
    fontSize: 13,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  memberBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 12,
  },
  memberText: {
    color: theme.colors.textMuted,
    fontSize: 11,
  },

  // Glass Card
  glassCard: {
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 14,
    marginBottom: 12,
  },

  // Stats Grid
  statsGrid: {
    flexDirection: 'row',
    padding: 18,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  statTitle: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    marginTop: 4,
    letterSpacing: 0.5,
  },
  statDivider: {
    width: 1,
    backgroundColor: theme.colors.divider,
  },

  // Streak Card
  streakCard: {
    flexDirection: 'row',
    padding: 20,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  statIconBox: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 0,
  },
  statValue: {
    color: theme.colors.text,
    fontSize: 24,
    fontWeight: '700',
  },
  statLabel: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  streakDivider: {
    width: 1,
    backgroundColor: theme.colors.divider,
    marginVertical: 4,
  },

  // Section Header
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    marginBottom: 10,
  },
  sectionIcon: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 0,
  },
  sectionTitle: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
  },

  // Privacy Toggles
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  privacyIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 0,
  },
  privacyContent: {
    flex: 1,
  },
  privacyLabel: {
    color: theme.colors.text,
    fontSize: 13,
    fontWeight: '500',
  },
  privacyDesc: {
    color: theme.colors.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  toggleBox: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.glassMedium,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 0,
  },

  // Menu Rows
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  menuRowLast: {
    borderBottomWidth: 0,
  },
  menuIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 0,
  },
  menuLabel: {
    flex: 1,
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: '500',
  },

  // Modal styles - Enhanced
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#0A0A0D',
    borderTopWidth: 1,
    borderTopColor: theme.colors.glassBorder,
    padding: 20,
    paddingBottom: 40,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  modalCancel: {
    color: theme.colors.textSecondary,
    fontSize: 14,
  },
  modalSave: {
    fontSize: 14,
    fontWeight: '600',
  },
  bioInput: {
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 12,
    padding: 14,
    color: theme.colors.text,
    fontSize: 14,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  nameInput: {
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 12,
    padding: 14,
    color: theme.colors.text,
    fontSize: 16,
  },
  charCount: {
    color: theme.colors.textMuted,
    fontSize: 11,
    textAlign: 'right',
    marginTop: 8,
  },

  // Insights Card
  insightsCard: {
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 14,
    padding: 16,
    marginTop: 12,
  },
  insightsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  insightsTitle: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  insightsSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
});
