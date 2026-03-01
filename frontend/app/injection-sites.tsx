import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../src/utils/theme';
import { injectionSiteAPI } from '../src/services/api';

interface InjectionSite {
  id: string;
  site_name: string;
  body_area: string;
  last_used: string | null;
  use_count: number;
}

interface InjectionLog {
  id: string;
  peptide_name: string;
  site_name: string;
  body_area: string;
  timestamp: string;
  notes?: string;
}

const BODY_AREA_ICONS: { [key: string]: string } = {
  arm: 'body',
  glute: 'body',
  abdomen: 'body',
  thigh: 'body',
};

const BODY_AREA_COLORS: { [key: string]: string } = {
  arm: '#4CAF50',
  glute: '#2196F3',
  abdomen: '#FF9800',
  thigh: '#9C27B0',
};

export default function InjectionSiteScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sites, setSites] = useState<InjectionSite[]>([]);
  const [history, setHistory] = useState<InjectionLog[]>([]);
  const [recommendedSite, setRecommendedSite] = useState<string | null>(null);
  const [selectedArea, setSelectedArea] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [sitesData, historyData] = await Promise.all([
        injectionSiteAPI.getSites(),
        injectionSiteAPI.getHistory(20),
      ]);
      setSites(sitesData.sites || []);
      setRecommendedSite(sitesData.recommended_site);
      setHistory(historyData || []);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, []);

  const formatDate = (dateStr: string) => {
    if (!dateStr) return 'Never used';
    const date = new Date(dateStr);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const getDaysRest = (lastUsed: string | null) => {
    if (!lastUsed) return 999;
    const date = new Date(lastUsed);
    const now = new Date();
    return Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
  };

  const getSiteStatus = (lastUsed: string | null) => {
    const daysRest = getDaysRest(lastUsed);
    if (daysRest >= 7) return { color: theme.colors.success, label: 'Ready' };
    if (daysRest >= 3) return { color: theme.colors.warning, label: 'Resting' };
    return { color: theme.colors.error, label: 'Recent' };
  };

  // Group sites by body area
  const groupedSites = sites.reduce((acc: { [key: string]: InjectionSite[] }, site) => {
    if (!acc[site.body_area]) acc[site.body_area] = [];
    acc[site.body_area].push(site);
    return acc;
  }, {});

  const bodyAreas = Object.keys(groupedSites);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Injection Sites</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.accent} />
        }
      >
        {/* Recommended Site Card */}
        {recommendedSite && (
          <View style={styles.recommendedCard}>
            <View style={styles.recommendedHeader}>
              <Ionicons name="checkmark-circle" size={20} color={theme.colors.success} />
              <Text style={styles.recommendedLabel}>RECOMMENDED NEXT</Text>
            </View>
            <Text style={styles.recommendedSite}>{recommendedSite}</Text>
            <Text style={styles.recommendedNote}>
              This site has had the longest rest period
            </Text>
          </View>
        )}

        {/* Info Card */}
        <View style={styles.infoCard}>
          <Ionicons name="information-circle" size={18} color={theme.colors.accent} />
          <Text style={styles.infoText}>
            Rotate injection sites to prevent tissue damage and ensure optimal absorption. 
            Wait at least 3-7 days before reusing the same site.
          </Text>
        </View>

        {/* Body Area Tabs */}
        <View style={styles.areaTabs}>
          <TouchableOpacity
            style={[styles.areaTab, !selectedArea && styles.areaTabActive]}
            onPress={() => setSelectedArea(null)}
          >
            <Text style={[styles.areaTabText, !selectedArea && styles.areaTabTextActive]}>All</Text>
          </TouchableOpacity>
          {bodyAreas.map((area) => (
            <TouchableOpacity
              key={area}
              style={[
                styles.areaTab,
                selectedArea === area && styles.areaTabActive,
                { borderColor: BODY_AREA_COLORS[area] || theme.colors.accent }
              ]}
              onPress={() => setSelectedArea(area)}
            >
              <Text style={[styles.areaTabText, selectedArea === area && styles.areaTabTextActive]}>
                {area.charAt(0).toUpperCase() + area.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Sites Grid */}
        <View style={styles.sitesGrid}>
          {(selectedArea ? groupedSites[selectedArea] : sites).map((site) => {
            const status = getSiteStatus(site.last_used);
            const isRecommended = site.site_name === recommendedSite;
            
            return (
              <View
                key={site.id}
                style={[
                  styles.siteCard,
                  isRecommended && styles.siteCardRecommended
                ]}
              >
                <View style={styles.siteHeader}>
                  <View style={[styles.statusDot, { backgroundColor: status.color }]} />
                  <Text style={styles.statusText}>{status.label}</Text>
                </View>
                
                <Text style={styles.siteName}>{site.site_name}</Text>
                
                <View style={styles.siteStats}>
                  <View style={styles.siteStat}>
                    <Ionicons name="time-outline" size={14} color={theme.colors.textSecondary} />
                    <Text style={styles.siteStatText}>{formatDate(site.last_used)}</Text>
                  </View>
                  <View style={styles.siteStat}>
                    <Ionicons name="repeat" size={14} color={theme.colors.textSecondary} />
                    <Text style={styles.siteStatText}>{site.use_count}x used</Text>
                  </View>
                </View>
                
                {isRecommended && (
                  <View style={styles.recommendedBadge}>
                    <Ionicons name="star" size={12} color={theme.colors.warning} />
                    <Text style={styles.recommendedBadgeText}>Best choice</Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {/* Recent History */}
        {history.length > 0 && (
          <View style={styles.historySection}>
            <Text style={styles.sectionTitle}>Recent Injections</Text>
            {history.slice(0, 10).map((log, index) => (
              <View key={log.id || index} style={styles.historyItem}>
                <View style={[
                  styles.historyDot,
                  { backgroundColor: BODY_AREA_COLORS[log.body_area] || theme.colors.accent }
                ]} />
                <View style={styles.historyContent}>
                  <Text style={styles.historyPeptide}>{log.peptide_name}</Text>
                  <Text style={styles.historySite}>{log.site_name}</Text>
                </View>
                <Text style={styles.historyTime}>
                  {formatDate(log.timestamp)}
                </Text>
              </View>
            ))}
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: 'bold',
  },
  headerSpacer: {
    width: 32,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  recommendedCard: {
    backgroundColor: 'rgba(0,230,118,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(0,230,118,0.2)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  recommendedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  recommendedLabel: {
    color: theme.colors.success,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  recommendedSite: {
    color: theme.colors.text,
    fontSize: 20,
    fontWeight: 'bold',
  },
  recommendedNote: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    marginTop: 4,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    padding: 14,
    borderRadius: 12,
    marginBottom: 20,
  },
  infoText: {
    flex: 1,
    color: theme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  areaTabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  areaTab: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  areaTabActive: {
    backgroundColor: theme.colors.accentGlow,
    borderColor: theme.colors.accent,
  },
  areaTabText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  areaTabTextActive: {
    color: theme.colors.accent,
  },
  sitesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  siteCard: {
    width: '48%',
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 12,
    padding: 14,
  },
  siteCardRecommended: {
    borderColor: theme.colors.success,
    backgroundColor: 'rgba(0,230,118,0.05)',
  },
  siteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 12,
  },
  statusText: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    fontWeight: '600',
  },
  siteName: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  siteStats: {
    gap: 4,
  },
  siteStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  siteStatText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
  },
  recommendedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
    paddingVertical: 4,
    paddingHorizontal: 8,
    backgroundColor: 'rgba(255,193,7,0.1)',
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  recommendedBadgeText: {
    color: theme.colors.warning,
    fontSize: 10,
    fontWeight: '600',
  },
  historySection: {
    marginTop: 8,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  historyDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 12,
  },
  historyContent: {
    flex: 1,
  },
  historyPeptide: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: '500',
  },
  historySite: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  historyTime: {
    color: theme.colors.textMuted,
    fontSize: 11,
  },
});
