import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme, useTheme } from '../src/utils/theme';
import { insightsAPI } from '../src/services/api';

interface Insight {
  type: 'success' | 'warning' | 'tip' | 'caution' | 'milestone';
  icon: string;
  title: string;
  message: string;
  priority: number;
}

const TYPE_CONFIG: Record<string, { bg: string; border: string; color: string }> = {
  success: { bg: 'rgba(0,230,118,0.08)', border: 'rgba(0,230,118,0.2)', color: '#00E676' },
  warning: { bg: 'rgba(255,184,0,0.08)', border: 'rgba(255,184,0,0.2)', color: '#FFB800' },
  tip: { bg: 'rgba(33,150,243,0.08)', border: 'rgba(33,150,243,0.2)', color: '#2196F3' },
  caution: { bg: 'rgba(255,68,102,0.08)', border: 'rgba(255,68,102,0.2)', color: '#FF4466' },
  milestone: { bg: 'rgba(156,39,176,0.08)', border: 'rgba(156,39,176,0.2)', color: '#9C27B0' },
};

export default function InsightsScreen() {
  const router = useRouter();
  const t = useTheme();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [insights, setInsights] = useState<Insight[]>([]);
  const [generatedAt, setGeneratedAt] = useState('');
  const [source, setSource] = useState('');
  const [adherencePct, setAdherencePct] = useState(0);

  useEffect(() => {
    loadInsights();
  }, []);

  const loadInsights = async () => {
    try {
      const data = await insightsAPI.get();
      setInsights(data.insights || []);
      setGeneratedAt(data.generated_at || '');
      setSource(data.source || 'rule-based');
      setAdherencePct(data.adherence_pct || 0);
    } catch (error) {
      console.error('Failed to load insights:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadInsights();
    setRefreshing(false);
  }, []);

  const formatTime = (iso: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={t.colors.accent} />
          <Text style={styles.loadingText}>Analyzing your data...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton} data-testid="insights-back">
          <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Insights</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.colors.accent} />}
      >
        {/* Adherence Summary */}
        {adherencePct > 0 && (
          <View style={styles.adherenceBanner} data-testid="adherence-banner">
            <View style={styles.adherenceCircle}>
              <Text style={styles.adherencePct}>{Math.round(adherencePct)}%</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.adherenceLabel}>Weekly Adherence</Text>
              <Text style={styles.adherenceSource}>
                {source === 'ai' ? 'AI-powered analysis' : 'Rule-based analysis'}
              </Text>
            </View>
          </View>
        )}

        {/* Info Banner */}
        <View style={styles.infoBanner}>
          <Ionicons name="sparkles" size={18} color={t.colors.accent} />
          <Text style={styles.infoText}>
            Personalized insights based on your dosing patterns, side effects, and protocols.
          </Text>
        </View>

        {generatedAt && (
          <Text style={styles.generatedAt}>Updated {formatTime(generatedAt)}</Text>
        )}

        {insights.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="analytics-outline" size={56} color={theme.colors.textMuted} />
            <Text style={styles.emptyTitle}>No Insights Yet</Text>
            <Text style={styles.emptySubtitle}>
              Start logging doses and tracking your protocol to receive personalized insights.
            </Text>
          </View>
        ) : (
          insights.map((insight, idx) => {
            const config = TYPE_CONFIG[insight.type] || TYPE_CONFIG.tip;
            return (
              <View
                key={idx}
                style={[styles.insightCard, { backgroundColor: config.bg, borderColor: config.border }]}
                data-testid={`insight-card-${idx}`}
              >
                <View style={styles.insightHeader}>
                  <View style={[styles.insightIconBox, { backgroundColor: config.color + '20' }]}>
                    <Ionicons name={insight.icon as any} size={20} color={config.color} />
                  </View>
                  <View style={[styles.typeBadge, { backgroundColor: config.color + '15' }]}>
                    <Text style={[styles.typeText, { color: config.color }]}>
                      {insight.type.toUpperCase()}
                    </Text>
                  </View>
                </View>
                <Text style={styles.insightTitle}>{insight.title}</Text>
                <Text style={styles.insightMessage}>{insight.message}</Text>
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  loadingText: { color: theme.colors.textSecondary, fontSize: 14 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: theme.colors.border,
  },
  backButton: { padding: 4 },
  headerTitle: { color: theme.colors.text, fontSize: 18, fontWeight: 'bold' },
  headerSpacer: { width: 32 },
  scroll: { flex: 1 },
  scrollContent: { padding: 16 },
  infoBanner: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder,
    padding: 14, borderRadius: 4, marginBottom: 8,
  },
  infoText: { flex: 1, color: theme.colors.textSecondary, fontSize: 12, lineHeight: 18 },
  generatedAt: { color: theme.colors.textMuted, fontSize: 11, textAlign: 'right', marginBottom: 16 },
  emptyState: { alignItems: 'center', paddingVertical: 60 },
  emptyTitle: { color: theme.colors.text, fontSize: 18, fontWeight: '600', marginTop: 16 },
  emptySubtitle: { color: theme.colors.textSecondary, fontSize: 14, marginTop: 8, textAlign: 'center', paddingHorizontal: 32 },
  insightCard: {
    borderWidth: 1, borderRadius: 4, padding: 16, marginBottom: 12,
  },
  insightHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  insightIconBox: { width: 36, height: 36, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  typeText: { fontSize: 9, fontWeight: '700', letterSpacing: 1 },
  insightTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '600', marginBottom: 6 },
  insightMessage: { color: theme.colors.textSecondary, fontSize: 13, lineHeight: 20 },

  // Adherence Banner
  adherenceBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder,
    padding: 14, borderRadius: 4, marginBottom: 12,
  },
  adherenceCircle: {
    width: 48, height: 48, borderRadius: 24,
    borderWidth: 3, borderColor: theme.colors.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  adherencePct: { color: theme.colors.accent, fontSize: 14, fontWeight: '700' },
  adherenceLabel: { color: theme.colors.text, fontSize: 14, fontWeight: '600' },
  adherenceSource: { color: theme.colors.textMuted, fontSize: 11, marginTop: 2 },
});
