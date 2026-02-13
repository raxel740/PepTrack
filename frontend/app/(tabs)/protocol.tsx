import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { theme } from '../../src/utils/theme';
import { DoseCard } from '../../src/components/DoseCard';
import { dashboardAPI, dosesAPI, protocolsAPI } from '../../src/services/api';
import { Dashboard, Protocol, ScheduledDose } from '../../src/types';
import { format } from 'date-fns';
import { useFadeIn } from '../../src/utils/animations';
import { AnimatedCard } from '../../src/utils/animations';

export default function ProtocolScreen() {
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [protocols, setProtocols] = useState<Protocol[]>([]);
  const [selectedView, setSelectedView] = useState<'today' | 'protocols'>('today');
  
  const loadData = async () => {
    try {
      const [dashboardData, protocolsData] = await Promise.all([
        dashboardAPI.get(),
        protocolsAPI.getAll(),
      ]);
      setDashboard(dashboardData);
      setProtocols(protocolsData);
    } catch (error) {
      console.error('Failed to load data:', error);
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
  
  const handleLogDose = async (dose: ScheduledDose) => {
    await dosesAPI.log({
      protocol_id: dose.protocol_id,
      peptide_id: dose.peptide_id,
      peptide_name: dose.peptide_name,
      dose_mcg: dose.dose_mcg,
      scheduled_date: format(new Date(), 'yyyy-MM-dd'),
    });
    await loadData();
  };
  
  const handleDeleteProtocol = (protocol: Protocol) => {
    Alert.alert(
      'Delete Protocol',
      `Are you sure you want to delete "${protocol.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await protocolsAPI.delete(protocol.id);
              await loadData();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete protocol');
            }
          },
        },
      ]
    );
  };
  
  const handleToggleProtocol = async (protocol: Protocol) => {
    try {
      await protocolsAPI.toggle(protocol.id);
      await loadData();
    } catch (error) {
      Alert.alert('Error', 'Failed to toggle protocol');
    }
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
        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={styles.quickActionButton}
            onPress={() => router.push('/reminders')}
          >
            <Ionicons name="notifications" size={20} color={theme.colors.accent} />
            <Text style={styles.quickActionText}>Reminders</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickActionButton}
            onPress={() => router.push('/protocol/create')}
          >
            <Ionicons name="add-circle" size={20} color={theme.colors.success} />
            <Text style={styles.quickActionText}>New Protocol</Text>
          </TouchableOpacity>
        </View>

        {/* Streak Card */}
        {dashboard && (
          <AnimatedCard delay={100}>
            <View style={styles.streakCard}>
              <View style={styles.streakHeader}>
                <Ionicons name="flame" size={32} color={theme.colors.warning} />
                <View style={styles.streakInfo}>
                  <Text style={styles.streakValue}>{dashboard.user.current_streak}</Text>
                  <Text style={styles.streakLabel}>Day Streak</Text>
                </View>
              </View>
              <View style={styles.streakStats}>
                <View style={styles.streakStat}>
                  <Text style={styles.statValue}>{dashboard.user.longest_streak}</Text>
                  <Text style={styles.statLabel}>Best Streak</Text>
                </View>
                <View style={styles.streakStat}>
                  <Text style={styles.statValue}>{dashboard.user.total_doses_logged}</Text>
                  <Text style={styles.statLabel}>Total Doses</Text>
                </View>
                <View style={styles.streakStat}>
                  <Text style={styles.statValue}>{dashboard.motivations_this_week}</Text>
                  <Text style={styles.statLabel}>Motivations</Text>
                </View>
              </View>
            </View>
          </AnimatedCard>
        )}
        
        {/* View Toggle */}
        <View style={styles.viewToggle}>
          <TouchableOpacity
            style={[styles.viewButton, selectedView === 'today' && styles.viewButtonActive]}
            onPress={() => setSelectedView('today')}
          >
            <Text style={[styles.viewButtonText, selectedView === 'today' && styles.viewButtonTextActive]}>
              Today&apos;s Doses
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.viewButton, selectedView === 'protocols' && styles.viewButtonActive]}
            onPress={() => setSelectedView('protocols')}
          >
            <Text style={[styles.viewButtonText, selectedView === 'protocols' && styles.viewButtonTextActive]}>
              My Protocols
            </Text>
          </TouchableOpacity>
        </View>
        
        {selectedView === 'today' ? (
          <>
            {/* Today's Progress */}
            {dashboard && (
              <View style={styles.progressContainer}>
                <Text style={styles.progressText}>
                  {dashboard.completed_today} / {dashboard.total_today} doses completed
                </Text>
                <View style={styles.progressBar}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${dashboard.total_today > 0
                          ? (dashboard.completed_today / dashboard.total_today) * 100
                          : 0}%`,
                      },
                    ]}
                  />
                </View>
              </View>
            )}
            
            {/* Today's Scheduled Doses */}
            {dashboard?.scheduled_today && dashboard.scheduled_today.length > 0 ? (
              dashboard.scheduled_today.map((dose, index) => (
                <AnimatedCard key={`${dose.peptide_id}-${index}`} delay={200 + index * 80}>
                  <DoseCard
                    dose={dose}
                    onLog={() => handleLogDose(dose)}
                  />
                </AnimatedCard>
              ))
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="calendar-outline" size={48} color={theme.colors.textMuted} />
                <Text style={styles.emptyText}>No doses scheduled for today</Text>
                <TouchableOpacity
                  style={styles.createButton}
                  onPress={() => router.push('/protocol/create')}
                >
                  <Text style={styles.createButtonText}>Create Protocol</Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        ) : (
          <>
            {/* Protocols List */}
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => router.push('/protocol/create')}
            >
              <Ionicons name="add" size={24} color={theme.colors.background} />
              <Text style={styles.addButtonText}>Create New Protocol</Text>
            </TouchableOpacity>
            
            {protocols.length > 0 ? (
              protocols.map((protocol, index) => (
                <AnimatedCard key={protocol.id} delay={100 + index * 60}>
                  <View style={styles.protocolCard}>
                  <View style={styles.protocolHeader}>
                    <View style={styles.protocolInfo}>
                      <Text style={styles.protocolName}>{protocol.name}</Text>
                      <View style={[styles.statusBadge, !protocol.is_active && styles.statusBadgeInactive]}>
                        <Text style={styles.statusText}>
                          {protocol.is_active ? 'Active' : 'Paused'}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.protocolActions}>
                      <TouchableOpacity
                        style={styles.actionButton}
                        onPress={() => handleToggleProtocol(protocol)}
                      >
                        <Ionicons
                          name={protocol.is_active ? 'pause' : 'play'}
                          size={20}
                          color={theme.colors.textSecondary}
                        />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.actionButton}
                        onPress={() => router.push(`/protocol/${protocol.id}`)}
                      >
                        <Ionicons name="pencil" size={20} color={theme.colors.textSecondary} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.actionButton}
                        onPress={() => handleDeleteProtocol(protocol)}
                      >
                        <Ionicons name="trash" size={20} color={theme.colors.error} />
                      </TouchableOpacity>
                    </View>
                  </View>
                  
                  <View style={styles.peptidesList}>
                    {protocol.peptides.map((peptide, index) => (
                      <View key={index} style={styles.peptideItem}>
                        <Text style={styles.peptideItemName}>{peptide.peptide_name}</Text>
                        <Text style={styles.peptideItemDose}>
                          {peptide.dose_mcg} mcg • {peptide.schedule_type}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              </AnimatedCard>
              ))
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="flask-outline" size={48} color={theme.colors.textMuted} />
                <Text style={styles.emptyText}>No protocols yet</Text>
                <Text style={styles.emptySubtext}>Create a protocol to track your peptides</Text>
              </View>
            )}
          </>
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
  quickActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  quickActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.sm,
    gap: theme.spacing.xs,
  },
  quickActionText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
  },
  streakCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
  },
  streakHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  streakInfo: {
    marginLeft: theme.spacing.md,
  },
  streakValue: {
    color: theme.colors.warning,
    fontSize: theme.fontSize.xxxl,
    fontWeight: 'bold',
  },
  streakLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  streakStats: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: theme.spacing.md,
  },
  streakStat: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: 'bold',
  },
  statLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
  },
  viewToggle: {
    flexDirection: 'row',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: 4,
    marginBottom: theme.spacing.md,
  },
  viewButton: {
    flex: 1,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.sm,
    alignItems: 'center',
  },
  viewButtonActive: {
    backgroundColor: theme.colors.accent,
  },
  viewButtonText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  viewButtonTextActive: {
    color: theme.colors.background,
  },
  progressContainer: {
    marginBottom: theme.spacing.md,
  },
  progressText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginBottom: theme.spacing.xs,
  },
  progressBar: {
    height: 8,
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.full,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: theme.colors.success,
    borderRadius: theme.borderRadius.full,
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
  createButton: {
    backgroundColor: theme.colors.accent,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    marginTop: theme.spacing.md,
  },
  createButtonText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.accent,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  addButtonText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  protocolCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  protocolHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.md,
  },
  protocolInfo: {
    flex: 1,
  },
  protocolName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: '600',
  },
  statusBadge: {
    backgroundColor: theme.colors.success + '20',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.sm,
    alignSelf: 'flex-start',
    marginTop: theme.spacing.xs,
  },
  statusBadgeInactive: {
    backgroundColor: theme.colors.textMuted + '20',
  },
  statusText: {
    color: theme.colors.success,
    fontSize: theme.fontSize.xs,
  },
  protocolActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  actionButton: {
    padding: theme.spacing.xs,
  },
  peptidesList: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: theme.spacing.sm,
  },
  peptideItem: {
    paddingVertical: theme.spacing.xs,
  },
  peptideItemName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
  },
  peptideItemDose: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
});
