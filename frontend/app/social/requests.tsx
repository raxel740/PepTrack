import React, { useState, useEffect } from 'react';
import { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { theme, useTheme } from '../../src/utils/theme';
import { friendsAPI } from '../../src/services/api';
import { FriendRequest } from '../../src/types';

export default function FriendRequestsScreen() {
  const t = useTheme();
  const styles = useMemo(() => makeRequestsStyles(t.colors), [t]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  
  useEffect(() => {
    loadRequests();
  }, []);
  
  const loadRequests = async () => {
    try {
      const data = await friendsAPI.getRequests();
      setRequests(data);
    } catch (error) {
      console.error('Failed to load requests:', error);
    } finally {
      setLoading(false);
    }
  };
  
  const onRefresh = async () => {
    setRefreshing(true);
    await loadRequests();
    setRefreshing(false);
  };
  
  const handleAccept = async (request: FriendRequest) => {
    setProcessingId(request.id);
    try {
      await friendsAPI.acceptRequest(request.id);
      Alert.alert('Success', `You are now friends with ${request.from_user.display_name}!`);
      setRequests(requests.filter(r => r.id !== request.id));
    } catch (error) {
      Alert.alert('Error', 'Failed to accept request');
    } finally {
      setProcessingId(null);
    }
  };
  
  const handleDecline = async (request: FriendRequest) => {
    setProcessingId(request.id);
    try {
      await friendsAPI.declineRequest(request.id);
      setRequests(requests.filter(r => r.id !== request.id));
    } catch (error) {
      Alert.alert('Error', 'Failed to decline request');
    } finally {
      setProcessingId(null);
    }
  };
  
  const renderRequest = ({ item }: { item: FriendRequest }) => (
    <View style={styles.requestCard}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>
          {item.from_user.display_name.charAt(0).toUpperCase()}
        </Text>
      </View>
      <View style={styles.requestInfo}>
        <Text style={styles.userName}>{item.from_user.display_name}</Text>
        <Text style={styles.requestText}>wants to be your friend</Text>
      </View>
      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.actionButton, styles.acceptButton]}
          onPress={() => handleAccept(item)}
          disabled={processingId === item.id}
        >
          {processingId === item.id ? (
            <ActivityIndicator size="small" color={t.colors.background} />
          ) : (
            <Ionicons name="checkmark" size={20} color={t.colors.background} />
          )}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, styles.declineButton]}
          onPress={() => handleDecline(item)}
          disabled={processingId === item.id}
        >
          <Ionicons name="close" size={20} color={t.colors.text} />
        </TouchableOpacity>
      </View>
    </View>
  );
  
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={t.colors.accent} />
      </View>
    );
  }
  
  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {requests.length > 0 ? (
        <FlatList
          data={requests}
          keyExtractor={(item) => item.id}
          renderItem={renderRequest}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.colors.accent} />
          }
        />
      ) : (
        <View style={styles.emptyState}>
          <Ionicons name="mail-outline" size={48} color={t.colors.textMuted} />
          <Text style={styles.emptyText}>No pending requests</Text>
          <Text style={styles.emptySubtext}>Friend requests will appear here</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const makeRequestsStyles = (c: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: c.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: c.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: theme.spacing.md,
  },
  requestCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: c.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: c.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: c.background,
    fontSize: theme.fontSize.lg,
    fontWeight: 'bold',
  },
  requestInfo: {
    flex: 1,
    marginLeft: theme.spacing.md,
  },
  userName: {
    color: c.text,
    fontSize: theme.fontSize.lg,
    fontWeight: '600',
  },
  requestText: {
    color: c.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  actions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  actionButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptButton: {
    backgroundColor: c.success,
  },
  declineButton: {
    backgroundColor: c.cardElevated,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.xl,
  },
  emptyText: {
    color: c.text,
    fontSize: theme.fontSize.lg,
    marginTop: theme.spacing.md,
  },
  emptySubtext: {
    color: c.textSecondary,
    fontSize: theme.fontSize.md,
    marginTop: theme.spacing.xs,
  },
});
