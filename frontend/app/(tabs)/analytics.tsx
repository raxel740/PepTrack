import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
  Share,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Rect, Line, Text as SvgText, G, Defs, LinearGradient, Stop } from 'react-native-svg';
import { theme, useTheme } from '../../src/utils/theme';
import { useAuthStore } from '../../src/store/authStore';
import { analyticsAPI, remindersAPI, peptidesAPI } from '../../src/services/api';
import { useFocusEffect } from 'expo-router';

type Period = '7d' | '30d' | '90d' | 'custom';

interface DayData {
  date: string;
  count: number;
}

interface AnalyticsSummary {
  total_doses: number;
  total_days: number;
  days_with_doses: number;
  adherence_percent: number;
  expected_daily: number;
  top_peptides: Array<{ name: string; count: number }>;
  best_day: string;
  doses_by_day_of_week: Array<{ day: string; avg: number }>;
}

interface ReminderItem {
  peptide_id: string;
  peptide_name: string;
  time: string;
  enabled: boolean;
}

function formatDate(d: Date): string {
  return d.toISOString().split('T')[0];
}

function getDateRange(period: Period, customStart?: string, customEnd?: string): { start: string; end: string } {
  const today = new Date();
  if (period === 'custom' && customStart && customEnd) {
    return { start: customStart, end: customEnd };
  }
  const days = period === '7d' ? 6 : period === '30d' ? 29 : 89;
  const start = new Date(today);
  start.setDate(start.getDate() - days);
  return { start: formatDate(start), end: formatDate(today) };
}

// Simple bar chart using SVG
function BarChart({ data, accentColor, maxBars }: { data: DayData[]; accentColor: string; maxBars: number }) {
  const displayData = data.length > maxBars
    ? aggregateData(data, maxBars)
    : data;

  const maxVal = Math.max(1, ...displayData.map(d => d.count));
  const chartW = Math.max(300, displayData.length * 24);
  const chartH = 160;
  const barW = Math.min(18, (chartW - 40) / displayData.length - 4);
  const barGap = barW > 10 ? 4 : 2;

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12 }}>
      <Svg width={chartW} height={chartH + 30} viewBox={`0 0 ${chartW} ${chartH + 30}`}>
        <Defs>
          <LinearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={accentColor} stopOpacity="1" />
            <Stop offset="1" stopColor={accentColor} stopOpacity="0.4" />
          </LinearGradient>
        </Defs>
        {/* Grid lines */}
        {[0, 0.25, 0.5, 0.75, 1].map((frac, i) => (
          <Line
            key={`grid-${i}`}
            x1={0}
            y1={chartH - frac * chartH}
            x2={chartW}
            y2={chartH - frac * chartH}
            stroke="#222"
            strokeWidth={0.5}
          />
        ))}
        {/* Bars */}
        {displayData.map((d, i) => {
          const barH = (d.count / maxVal) * (chartH - 10);
          const x = 10 + i * (barW + barGap);
          const y = chartH - barH;
          return (
            <G key={i}>
              <Rect
                x={x}
                y={y}
                width={barW}
                height={Math.max(0, barH)}
                fill={d.count > 0 ? 'url(#barGrad)' : '#222'}
                rx={barW > 8 ? 3 : 1.5}
              />
              {barW >= 10 && (
                <SvgText
                  x={x + barW / 2}
                  y={chartH + 14}
                  fill="#666"
                  fontSize={7}
                  textAnchor="middle"
                >
                  {formatLabel(d.date, displayData.length)}
                </SvgText>
              )}
            </G>
          );
        })}
      </Svg>
    </ScrollView>
  );
}

function aggregateData(data: DayData[], maxBars: number): DayData[] {
  if (data.length <= maxBars) return data;
  const chunkSize = Math.ceil(data.length / maxBars);
  const result: DayData[] = [];
  for (let i = 0; i < data.length; i += chunkSize) {
    const chunk = data.slice(i, i + chunkSize);
    const total = chunk.reduce((s, d) => s + d.count, 0);
    result.push({ date: chunk[0].date, count: total });
  }
  return result;
}

function formatLabel(date: string, total: number): string {
  const d = new Date(date + 'T00:00:00');
  if (total <= 14) {
    return `${d.getMonth() + 1}/${d.getDate()}`;
  }
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export default function AnalyticsScreen() {
  const t = useTheme();
  const { user } = useAuthStore();
  const [period, setPeriod] = useState<Period>('7d');
  const [dailyData, setDailyData] = useState<DayData[]>([]);
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customStartInput, setCustomStartInput] = useState('');
  const [customEndInput, setCustomEndInput] = useState('');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [showRemindersModal, setShowRemindersModal] = useState(false);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [peptides, setPeptides] = useState<Array<{ id: string; name: string }>>([]);
  const [remindersLoading, setRemindersLoading] = useState(false);

  const fetchAnalytics = useCallback(async () => {
    try {
      const { start, end } = getDateRange(period, customStart, customEnd);
      const result = await analyticsAPI.getDoseHistory(start, end);
      setDailyData(result.daily_data || []);
      setSummary(result.summary || null);
    } catch (err) {
      console.error('Analytics fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [period, customStart, customEnd]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      fetchAnalytics();
    }, [fetchAnalytics])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchAnalytics();
  };

  const handlePeriodChange = (p: Period) => {
    if (p === 'custom') {
      setShowCustomModal(true);
    } else {
      setPeriod(p);
    }
  };

  const applyCustomRange = () => {
    // Validate YYYY-MM-DD
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(customStartInput) || !dateRegex.test(customEndInput)) {
      Alert.alert('Invalid Date', 'Please use YYYY-MM-DD format');
      return;
    }
    const start = new Date(customStartInput);
    const end = new Date(customEndInput);
    const today = new Date();
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    if (start > end) {
      Alert.alert('Invalid Range', 'Start date must be before end date');
      return;
    }
    if (start < sixMonthsAgo) {
      Alert.alert('Too Far Back', 'Custom range limited to 6 months');
      return;
    }
    if (end > today) {
      Alert.alert('Future Date', 'End date cannot be in the future');
      return;
    }

    setCustomStart(customStartInput);
    setCustomEnd(customEndInput);
    setPeriod('custom');
    setShowCustomModal(false);
  };

  const handleShare = async () => {
    try {
      const card = await analyticsAPI.getShareCard(period === 'custom' ? '30d' : period);
      const msg = [
        `PepTrack Progress`,
        `${card.display_name}'s Stats (${period === '7d' ? 'This Week' : period === '30d' ? 'This Month' : period === '90d' ? '3 Months' : 'Custom'})`,
        ``,
        `Total Doses: ${card.total_doses}`,
        `Active Days: ${card.active_days}/${card.total_days}`,
        `Adherence: ${card.adherence_percent}%`,
        `Current Streak: ${card.current_streak} days`,
        `Best Streak: ${card.longest_streak} days`,
        ``,
        `Tracked with PepTrack`,
      ].join('\n');

      if (Platform.OS === 'web') {
        if (navigator.share) {
          await navigator.share({ title: 'PepTrack Progress', text: msg });
        } else {
          await navigator.clipboard.writeText(msg);
          Alert.alert('Copied!', 'Progress card copied to clipboard');
        }
      } else {
        await Share.share({ message: msg, title: 'PepTrack Progress' });
      }
    } catch (err) {
      console.error('Share error:', err);
    }
  };

  // Reminders
  const loadReminders = async () => {
    setRemindersLoading(true);
    try {
      const [rems, peps] = await Promise.all([
        remindersAPI.get(),
        peptidesAPI.getAll(),
      ]);
      setReminders(rems || []);
      setPeptides((peps || []).map((p: any) => ({ id: p.id, name: p.name })));
    } catch (err) {
      console.error('Reminders load error:', err);
    }
    setRemindersLoading(false);
  };

  const addReminder = (peptide: { id: string; name: string }) => {
    if (reminders.some(r => r.peptide_id === peptide.id)) return;
    setReminders([...reminders, {
      peptide_id: peptide.id,
      peptide_name: peptide.name,
      time: '08:00',
      enabled: true,
    }]);
  };

  const updateReminderTime = (idx: number, time: string) => {
    const updated = [...reminders];
    updated[idx] = { ...updated[idx], time };
    setReminders(updated);
  };

  const toggleReminder = (idx: number) => {
    const updated = [...reminders];
    updated[idx] = { ...updated[idx], enabled: !updated[idx].enabled };
    setReminders(updated);
  };

  const removeReminder = (idx: number) => {
    setReminders(reminders.filter((_, i) => i !== idx));
  };

  const saveReminders = async () => {
    try {
      await remindersAPI.update(reminders);
      Alert.alert('Saved', 'Reminder preferences updated');
      setShowRemindersModal(false);
    } catch (err) {
      Alert.alert('Error', 'Failed to save reminders');
    }
  };

  const periods: { key: Period; label: string }[] = [
    { key: '7d', label: '7D' },
    { key: '30d', label: '30D' },
    { key: '90d', label: '3M' },
    { key: 'custom', label: 'Custom' },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: t.colors.background }]}>
      <View style={[styles.header, { backgroundColor: t.colors.background }]}>
        <Text style={styles.title}>Analytics</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={[styles.headerBtn, { backgroundColor: t.colors.accent + '20' }]}
            onPress={() => { loadReminders(); setShowRemindersModal(true); }}
            data-testid="reminders-btn"
          >
            <Ionicons name="notifications-outline" size={18} color={t.colors.accent} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.headerBtn, { backgroundColor: t.colors.accent + '20' }]}
            onPress={handleShare}
            data-testid="share-progress-btn"
          >
            <Ionicons name="share-outline" size={18} color={t.colors.accent} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.colors.accent} />
        }
      >
        {/* Period Selector */}
        <View style={styles.periodRow}>
          {periods.map(p => (
            <TouchableOpacity
              key={p.key}
              style={[
                styles.periodBtn,
                period === p.key && { backgroundColor: t.colors.accent },
              ]}
              onPress={() => handlePeriodChange(p.key)}
              data-testid={`period-${p.key}`}
            >
              <Text style={[
                styles.periodText,
                period === p.key && { color: '#000', fontWeight: '700' },
              ]}>
                {p.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        {period === 'custom' && customStart && (
          <Text style={styles.customRange}>{customStart} to {customEnd}</Text>
        )}

        {/* Summary Cards */}
        {summary && (
          <View style={styles.statsRow}>
            <View style={[styles.statCard, { borderLeftColor: t.colors.accent }]}>
              <Text style={styles.statValue}>{summary.total_doses}</Text>
              <Text style={styles.statLabel}>Total Doses</Text>
            </View>
            <View style={[styles.statCard, { borderLeftColor: t.colors.success }]}>
              <Text style={[styles.statValue, { color: t.colors.success }]}>{summary.adherence_percent}%</Text>
              <Text style={styles.statLabel}>Adherence</Text>
            </View>
            <View style={[styles.statCard, { borderLeftColor: t.colors.warning }]}>
              <Text style={[styles.statValue, { color: t.colors.warning }]}>{summary.days_with_doses}</Text>
              <Text style={styles.statLabel}>Active Days</Text>
            </View>
          </View>
        )}

        {/* Chart */}
        <View style={styles.chartCard}>
          <Text style={styles.chartTitle}>Dose History</Text>
          {dailyData.length > 0 ? (
            <BarChart data={dailyData} accentColor={t.colors.accent} maxBars={45} />
          ) : (
            <View style={styles.emptyChart}>
              <Ionicons name="bar-chart-outline" size={48} color={theme.colors.textMuted} />
              <Text style={styles.emptyText}>No dose data yet</Text>
              <Text style={styles.emptySubtext}>Log doses to see your history</Text>
            </View>
          )}
        </View>

        {/* Day of Week Analysis */}
        {summary && summary.doses_by_day_of_week && (
          <View style={styles.chartCard}>
            <Text style={styles.chartTitle}>Avg Doses by Day</Text>
            <Text style={styles.chartSubtitle}>Best day: {summary.best_day}</Text>
            <View style={styles.dowRow}>
              {summary.doses_by_day_of_week.map((dow, i) => {
                const maxAvg = Math.max(1, ...summary.doses_by_day_of_week.map(d => d.avg));
                const h = Math.max(4, (dow.avg / maxAvg) * 80);
                return (
                  <View key={i} style={styles.dowItem}>
                    <View
                      style={[
                        styles.dowBar,
                        {
                          height: h,
                          backgroundColor: dow.day === summary.best_day ? t.colors.accent : theme.colors.cardElevated,
                        },
                      ]}
                    />
                    <Text style={[styles.dowLabel, dow.day === summary.best_day && { color: t.colors.accent }]}>
                      {dow.day}
                    </Text>
                    <Text style={styles.dowAvg}>{dow.avg}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* Top Peptides */}
        {summary && summary.top_peptides && summary.top_peptides.length > 0 && (
          <View style={styles.chartCard}>
            <Text style={styles.chartTitle}>Top Peptides</Text>
            {summary.top_peptides.map((p, i) => (
              <View key={i} style={styles.peptideRow}>
                <View style={styles.peptideInfo}>
                  <Text style={styles.peptideRank}>#{i + 1}</Text>
                  <Text style={styles.peptideName}>{p.name}</Text>
                </View>
                <View style={styles.peptideBarWrap}>
                  <View
                    style={[
                      styles.peptideBar,
                      {
                        width: `${(p.count / summary.top_peptides[0].count) * 100}%`,
                        backgroundColor: t.colors.accent + (i === 0 ? 'FF' : '80'),
                      },
                    ]}
                  />
                </View>
                <Text style={styles.peptideCount}>{p.count}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Share Card */}
        <TouchableOpacity
          style={[styles.shareCard, { borderColor: t.colors.accent + '40' }]}
          onPress={handleShare}
          data-testid="share-card-btn"
        >
          <Ionicons name="share-social" size={24} color={t.colors.accent} />
          <View style={{ marginLeft: 12, flex: 1 }}>
            <Text style={styles.shareTitle}>Share Your Progress</Text>
            <Text style={styles.shareSubtitle}>Let your mates see how you are tracking</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={theme.colors.textSecondary} />
        </TouchableOpacity>
      </ScrollView>

      {/* Custom Date Range Modal */}
      <Modal visible={showCustomModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.colors.card }]}>
            <Text style={styles.modalTitle}>Custom Date Range</Text>
            <Text style={styles.modalSubtitle}>Up to 6 months</Text>

            <Text style={styles.inputLabel}>Start Date (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.modalInput}
              value={customStartInput}
              onChangeText={setCustomStartInput}
              placeholder="2025-01-01"
              placeholderTextColor={theme.colors.textMuted}
              data-testid="custom-start-input"
            />

            <Text style={styles.inputLabel}>End Date (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.modalInput}
              value={customEndInput}
              onChangeText={setCustomEndInput}
              placeholder="2025-06-30"
              placeholderTextColor={theme.colors.textMuted}
              data-testid="custom-end-input"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setShowCustomModal(false)}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalApply, { backgroundColor: t.colors.accent }]}
                onPress={applyCustomRange}
                data-testid="apply-custom-range"
              >
                <Text style={styles.modalApplyText}>Apply</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Reminders Modal */}
      <Modal visible={showRemindersModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.remindersModal, { backgroundColor: theme.colors.card }]}>
            <View style={styles.remindersHeader}>
              <Text style={styles.modalTitle}>Daily Reminders</Text>
              <TouchableOpacity onPress={() => setShowRemindersModal(false)}>
                <Ionicons name="close" size={24} color={theme.colors.text} />
              </TouchableOpacity>
            </View>
            <Text style={styles.remindersSubtitle}>Set a reminder for each peptide</Text>

            <ScrollView style={{ maxHeight: 350 }}>
              {reminders.map((r, idx) => (
                <View key={idx} style={styles.reminderRow}>
                  <TouchableOpacity onPress={() => toggleReminder(idx)} style={styles.reminderToggle}>
                    <Ionicons
                      name={r.enabled ? 'notifications' : 'notifications-off-outline'}
                      size={20}
                      color={r.enabled ? t.colors.accent : theme.colors.textMuted}
                    />
                  </TouchableOpacity>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.reminderName, !r.enabled && { opacity: 0.5 }]}>{r.peptide_name}</Text>
                  </View>
                  <TextInput
                    style={[styles.timeInput, !r.enabled && { opacity: 0.5 }]}
                    value={r.time}
                    onChangeText={(t) => updateReminderTime(idx, t)}
                    placeholder="HH:MM"
                    placeholderTextColor={theme.colors.textMuted}
                    editable={r.enabled}
                    data-testid={`reminder-time-${idx}`}
                  />
                  <TouchableOpacity onPress={() => removeReminder(idx)} style={{ padding: 8 }}>
                    <Ionicons name="trash-outline" size={18} color={theme.colors.error} />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>

            {/* Add peptide */}
            <Text style={[styles.inputLabel, { marginTop: 12 }]}>Add Peptide Reminder</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              {peptides
                .filter(p => !reminders.some(r => r.peptide_id === p.id))
                .slice(0, 10)
                .map(p => (
                  <TouchableOpacity
                    key={p.id}
                    style={[styles.addPeptideChip, { borderColor: t.colors.accent + '60' }]}
                    onPress={() => addReminder(p)}
                  >
                    <Ionicons name="add" size={14} color={t.colors.accent} />
                    <Text style={[styles.addPeptideText, { color: t.colors.accent }]}>{p.name}</Text>
                  </TouchableOpacity>
                ))}
            </ScrollView>

            <TouchableOpacity
              style={[styles.saveRemindersBtn, { backgroundColor: t.colors.accent }]}
              onPress={saveReminders}
              data-testid="save-reminders-btn"
            >
              <Text style={styles.saveRemindersBtnText}>Save Reminders</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xxl,
    fontWeight: '700',
  },
  headerActions: { flexDirection: 'row', gap: 8 },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: { padding: theme.spacing.md, paddingBottom: 40 },
  periodRow: {
    flexDirection: 'row',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: 4,
    marginBottom: theme.spacing.md,
  },
  periodBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
  },
  periodText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
  },
  customRange: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    textAlign: 'center',
    marginBottom: theme.spacing.sm,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: theme.spacing.md,
  },
  statCard: {
    flex: 1,
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    borderLeftWidth: 3,
  },
  statValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xxl,
    fontWeight: '700',
  },
  statLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: 2,
  },
  chartCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  chartTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: '600',
  },
  chartSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: 2,
  },
  emptyChart: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    marginTop: 12,
  },
  emptySubtext: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.sm,
    marginTop: 4,
  },
  dowRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    marginTop: 16,
    height: 120,
  },
  dowItem: { alignItems: 'center', flex: 1 },
  dowBar: {
    width: 28,
    borderRadius: 14,
    minHeight: 4,
  },
  dowLabel: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    marginTop: 6,
    fontWeight: '600',
  },
  dowAvg: {
    color: theme.colors.textMuted,
    fontSize: 9,
    marginTop: 2,
  },
  peptideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  peptideInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 110,
  },
  peptideRank: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    width: 24,
  },
  peptideName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    flex: 1,
  },
  peptideBarWrap: {
    flex: 1,
    height: 8,
    backgroundColor: theme.colors.cardElevated,
    borderRadius: 14,
    marginHorizontal: 8,
    overflow: 'hidden',
  },
  peptideBar: { height: '100%', borderRadius: 4 },
  peptideCount: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    width: 32,
    textAlign: 'right',
  },
  shareCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    borderWidth: 1,
  },
  shareTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  shareSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    marginTop: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.lg,
  },
  modalContent: {
    width: '100%',
    maxWidth: 400,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
  },
  modalTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: '700',
  },
  modalSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginBottom: theme.spacing.md,
  },
  inputLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginBottom: 4,
    marginTop: 8,
  },
  modalInput: {
    backgroundColor: theme.colors.inputBg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: theme.spacing.lg,
  },
  modalCancel: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: theme.borderRadius.sm,
  },
  modalCancelText: { color: theme.colors.textSecondary, fontWeight: '600' },
  modalApply: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: theme.borderRadius.sm,
  },
  modalApplyText: { color: '#000', fontWeight: '700' },
  remindersModal: {
    width: '100%',
    maxWidth: 480,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    maxHeight: '80%',
  },
  remindersHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  remindersSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginBottom: theme.spacing.md,
  },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.borderRadius.sm,
    padding: 10,
    marginBottom: 8,
  },
  reminderToggle: { padding: 4, marginRight: 8 },
  reminderName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
  },
  timeInput: {
    backgroundColor: theme.colors.inputBg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    width: 70,
    textAlign: 'center',
    marginRight: 4,
  },
  addPeptideChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: theme.borderRadius.full,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: 8,
  },
  addPeptideText: { fontSize: theme.fontSize.xs, marginLeft: 4 },
  saveRemindersBtn: {
    paddingVertical: 14,
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
  },
  saveRemindersBtnText: {
    color: '#000',
    fontWeight: '700',
    fontSize: theme.fontSize.md,
  },
});
