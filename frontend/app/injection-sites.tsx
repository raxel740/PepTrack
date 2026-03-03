import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Modal,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../src/utils/theme';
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

const BODY_AREAS = [
  { id: 'all', label: 'All', icon: 'body', color: '#00E676' },
  { id: 'arm', label: 'Arms', icon: 'body', color: '#4CAF50' },
  { id: 'glute', label: 'Glutes', icon: 'body', color: '#2196F3' },
  { id: 'abdomen', label: 'Abdomen', icon: 'body', color: '#FF9800' },
  { id: 'thigh', label: 'Thighs', icon: 'body', color: '#9C27B0' },
];

const BODY_AREA_COLORS: { [key: string]: string } = {
  arm: '#4CAF50',
  glute: '#2196F3',
  abdomen: '#FF9800',
  thigh: '#9C27B0',
};

export default function InjectionSiteScreen() {
  const router = useRouter();
  const t = useTheme();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sites, setSites] = useState<InjectionSite[]>([]);
  const [history, setHistory] = useState<InjectionLog[]>([]);
  const [recommendedSite, setRecommendedSite] = useState<string | null>(null);
  const [selectedArea, setSelectedArea] = useState<string>('all');
  
  // Log injection modal state
  const [showLogModal, setShowLogModal] = useState(false);
  const [selectedSiteForLog, setSelectedSiteForLog] = useState<InjectionSite | null>(null);
  const [peptideName, setPeptideName] = useState('');
  const [injectionNotes, setInjectionNotes] = useState('');
  const [isLogging, setIsLogging] = useState(false);
  
  // Add site modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newSiteName, setNewSiteName] = useState('');
  const [newSiteArea, setNewSiteArea] = useState('arm');
  const [isAdding, setIsAdding] = useState(false);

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
    if (daysRest >= 7) return { color: t.colors.success, label: 'Ready', priority: 3 };
    if (daysRest >= 3) return { color: t.colors.warning, label: 'Resting', priority: 2 };
    return { color: t.colors.error, label: 'Recent', priority: 1 };
  };

  // Group sites by body area
  const groupedSites = sites.reduce((acc: { [key: string]: InjectionSite[] }, site) => {
    if (!acc[site.body_area]) acc[site.body_area] = [];
    acc[site.body_area].push(site);
    return acc;
  }, {});

  const filteredSites = selectedArea === 'all' 
    ? sites 
    : groupedSites[selectedArea] || [];

  const handleSitePress = (site: InjectionSite) => {
    setSelectedSiteForLog(site);
    setPeptideName('');
    setInjectionNotes('');
    setShowLogModal(true);
  };

  const handleLogInjection = async () => {
    if (!selectedSiteForLog || !peptideName.trim()) {
      Alert.alert('Error', 'Please enter a peptide name');
      return;
    }

    setIsLogging(true);
    try {
      await injectionSiteAPI.logInjection({
        peptide_name: peptideName.trim(),
        site_name: selectedSiteForLog.site_name,
        body_area: selectedSiteForLog.body_area,
        notes: injectionNotes.trim() || undefined,
      });
      
      setShowLogModal(false);
      Alert.alert('Success', `Injection logged at ${selectedSiteForLog.site_name}`);
      await loadData();
    } catch (error) {
      console.error('Failed to log injection:', error);
      Alert.alert('Error', 'Failed to log injection');
    } finally {
      setIsLogging(false);
    }
  };

  const handleAddSite = async () => {
    if (!newSiteName.trim()) {
      Alert.alert('Error', 'Please enter a site name');
      return;
    }

    // Check for duplicate
    const exists = sites.some(s => s.site_name.toLowerCase() === newSiteName.trim().toLowerCase());
    if (exists) {
      Alert.alert('Error', 'A site with this name already exists');
      return;
    }

    setIsAdding(true);
    try {
      // Custom sites would need a backend endpoint - for now show a message
      Alert.alert('Coming Soon', 'Custom injection sites will be available in a future update.');
      setShowAddModal(false);
    } catch (error) {
      console.error('Failed to add site:', error);
      Alert.alert('Error', 'Failed to add site');
    } finally {
      setIsAdding(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: t.colors.background }]} edges={['top']}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={t.colors.accent} />
          <Text style={[styles.loadingText, { color: t.colors.textSecondary }]}>Loading sites...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: t.colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: t.colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={[styles.backButton, { backgroundColor: t.colors.glass }]}>
          <Ionicons name="arrow-back" size={24} color={t.colors.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: t.colors.text }]}>Injection Sites</Text>
          <Text style={[styles.headerSubtitle, { color: t.colors.textMuted }]}>Rotate for optimal absorption</Text>
        </View>
        <TouchableOpacity 
          style={[styles.addButton, { backgroundColor: t.colors.accent }]}
          onPress={() => {
            setNewSiteName('');
            setNewSiteArea('arm');
            setShowAddModal(true);
          }}
          data-testid="add-injection-site"
        >
          <Ionicons name="add" size={22} color="#000" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.colors.accent} />
        }
      >
        {/* Recommended Site Card */}
        {recommendedSite && (
          <View style={[styles.recommendedCard, { backgroundColor: 'rgba(0,230,118,0.08)', borderColor: 'rgba(0,230,118,0.2)' }]}>
            <View style={styles.recommendedHeader}>
              <Ionicons name="checkmark-circle" size={20} color={t.colors.success} />
              <Text style={[styles.recommendedLabel, { color: t.colors.success }]}>RECOMMENDED NEXT</Text>
            </View>
            <Text style={[styles.recommendedSite, { color: t.colors.text }]}>{recommendedSite}</Text>
            <Text style={[styles.recommendedNote, { color: t.colors.textSecondary }]}>
              This site has had the longest rest period
            </Text>
            <TouchableOpacity 
              style={[styles.quickLogButton, { backgroundColor: t.colors.success }]}
              onPress={() => {
                const site = sites.find(s => s.site_name === recommendedSite);
                if (site) handleSitePress(site);
              }}
              data-testid="quick-log-recommended"
            >
              <Ionicons name="add-circle" size={18} color="#000" />
              <Text style={styles.quickLogText}>Log Here</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Info Card */}
        <View style={[styles.infoCard, { backgroundColor: t.colors.glass, borderColor: t.colors.glassBorder }]}>
          <Ionicons name="information-circle" size={18} color={t.colors.accent} />
          <Text style={[styles.infoText, { color: t.colors.textSecondary }]}>
            Rotate injection sites to prevent tissue damage and ensure optimal absorption. 
            Wait at least 3-7 days before reusing the same site.
          </Text>
        </View>

        {/* Body Area Tabs */}
        <View style={styles.areaTabs}>
          {BODY_AREAS.map((area) => {
            const isActive = selectedArea === area.id;
            const areaCount = area.id === 'all' 
              ? sites.length 
              : (groupedSites[area.id]?.length || 0);
            
            return (
              <TouchableOpacity
                key={area.id}
                style={[
                  styles.areaTab,
                  { backgroundColor: t.colors.glass, borderColor: t.colors.glassBorder },
                  isActive && { backgroundColor: area.color + '20', borderColor: area.color }
                ]}
                onPress={() => setSelectedArea(area.id)}
                data-testid={`area-tab-${area.id}`}
              >
                <Text style={[
                  styles.areaTabText,
                  { color: t.colors.textSecondary },
                  isActive && { color: area.color }
                ]}>
                  {area.label}
                </Text>
                <View style={[styles.areaCountBadge, { backgroundColor: isActive ? area.color : t.colors.glass }]}>
                  <Text style={[styles.areaCountText, { color: isActive ? '#000' : t.colors.textMuted }]}>
                    {areaCount}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Status Legend */}
        <View style={[styles.legendCard, { backgroundColor: t.colors.glass, borderColor: t.colors.glassBorder }]}>
          <Text style={[styles.legendTitle, { color: t.colors.textSecondary }]}>Status</Text>
          <View style={styles.legendItems}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: t.colors.success }]} />
              <Text style={[styles.legendLabel, { color: t.colors.textMuted }]}>Ready (7+ days)</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: t.colors.warning }]} />
              <Text style={[styles.legendLabel, { color: t.colors.textMuted }]}>Resting (3-6 days)</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: t.colors.error }]} />
              <Text style={[styles.legendLabel, { color: t.colors.textMuted }]}>Recent (&lt;3 days)</Text>
            </View>
          </View>
        </View>

        {/* Sites Grid */}
        <Text style={[styles.sectionTitle, { color: t.colors.text }]}>
          {selectedArea === 'all' ? 'All Sites' : `${BODY_AREAS.find(a => a.id === selectedArea)?.label || ''} Sites`}
        </Text>
        <View style={styles.sitesGrid}>
          {filteredSites.length === 0 ? (
            <View style={[styles.emptyState, { backgroundColor: t.colors.glass, borderColor: t.colors.glassBorder }]}>
              <Ionicons name="body-outline" size={40} color={t.colors.textMuted} />
              <Text style={[styles.emptyText, { color: t.colors.textSecondary }]}>No sites in this area</Text>
            </View>
          ) : (
            filteredSites.map((site) => {
              const status = getSiteStatus(site.last_used);
              const isRecommended = site.site_name === recommendedSite;
              const areaColor = BODY_AREA_COLORS[site.body_area] || t.colors.accent;
              
              return (
                <TouchableOpacity
                  key={site.id}
                  style={[
                    styles.siteCard,
                    { backgroundColor: t.colors.glass, borderColor: t.colors.glassBorder },
                    isRecommended && { borderColor: t.colors.success, backgroundColor: 'rgba(0,230,118,0.05)' }
                  ]}
                  onPress={() => handleSitePress(site)}
                  activeOpacity={0.7}
                  data-testid={`site-card-${site.id}`}
                >
                  <View style={styles.siteHeader}>
                    <View style={[styles.areaIndicator, { backgroundColor: areaColor }]} />
                    <View style={[styles.statusDot, { backgroundColor: status.color }]} />
                    <Text style={[styles.statusText, { color: t.colors.textSecondary }]}>{status.label}</Text>
                  </View>
                  
                  <Text style={[styles.siteName, { color: t.colors.text }]}>{site.site_name}</Text>
                  
                  <View style={styles.siteStats}>
                    <View style={styles.siteStat}>
                      <Ionicons name="time-outline" size={14} color={t.colors.textSecondary} />
                      <Text style={[styles.siteStatText, { color: t.colors.textSecondary }]}>{formatDate(site.last_used || '')}</Text>
                    </View>
                    <View style={styles.siteStat}>
                      <Ionicons name="repeat" size={14} color={t.colors.textSecondary} />
                      <Text style={[styles.siteStatText, { color: t.colors.textSecondary }]}>{site.use_count}x used</Text>
                    </View>
                  </View>
                  
                  {isRecommended && (
                    <View style={styles.recommendedBadge}>
                      <Ionicons name="star" size={12} color={t.colors.warning} />
                      <Text style={[styles.recommendedBadgeText, { color: t.colors.warning }]}>Best choice</Text>
                    </View>
                  )}
                  
                  <TouchableOpacity 
                    style={[styles.logButton, { backgroundColor: t.colors.accent + '20' }]}
                    onPress={() => handleSitePress(site)}
                    data-testid={`log-button-${site.id}`}
                  >
                    <Ionicons name="add" size={16} color={t.colors.accent} />
                    <Text style={[styles.logButtonText, { color: t.colors.accent }]}>Log</Text>
                  </TouchableOpacity>
                </TouchableOpacity>
              );
            })
          )}
        </View>

        {/* Recent History */}
        {history.length > 0 && (
          <View style={styles.historySection}>
            <Text style={[styles.sectionTitle, { color: t.colors.text }]}>Recent Injections</Text>
            {history.slice(0, 10).map((log, index) => (
              <View 
                key={log.id || index} 
                style={[styles.historyItem, { borderBottomColor: t.colors.divider }]}
              >
                <View style={[
                  styles.historyDot,
                  { backgroundColor: BODY_AREA_COLORS[log.body_area] || t.colors.accent }
                ]} />
                <View style={styles.historyContent}>
                  <Text style={[styles.historyPeptide, { color: t.colors.text }]}>{log.peptide_name}</Text>
                  <Text style={[styles.historySite, { color: t.colors.textSecondary }]}>{log.site_name}</Text>
                </View>
                <Text style={[styles.historyTime, { color: t.colors.textMuted }]}>
                  {formatDate(log.timestamp)}
                </Text>
              </View>
            ))}
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Log Injection Modal */}
      <Modal
        visible={showLogModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowLogModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: t.colors.cardBg }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: t.colors.text }]}>Log Injection</Text>
              <TouchableOpacity onPress={() => setShowLogModal(false)}>
                <Ionicons name="close" size={24} color={t.colors.text} />
              </TouchableOpacity>
            </View>
            
            {selectedSiteForLog && (
              <View style={[styles.selectedSiteInfo, { backgroundColor: t.colors.glass }]}>
                <Ionicons name="locate" size={20} color={BODY_AREA_COLORS[selectedSiteForLog.body_area] || t.colors.accent} />
                <View>
                  <Text style={[styles.selectedSiteName, { color: t.colors.text }]}>{selectedSiteForLog.site_name}</Text>
                  <Text style={[styles.selectedSiteArea, { color: t.colors.textSecondary }]}>
                    {selectedSiteForLog.body_area.charAt(0).toUpperCase() + selectedSiteForLog.body_area.slice(1)}
                  </Text>
                </View>
              </View>
            )}

            <Text style={[styles.inputLabel, { color: t.colors.textSecondary }]}>Peptide/Compound Name *</Text>
            <TextInput
              style={[styles.input, { backgroundColor: t.colors.glass, color: t.colors.text, borderColor: t.colors.glassBorder }]}
              placeholder="e.g., BPC-157, TB-500"
              placeholderTextColor={t.colors.textMuted}
              value={peptideName}
              onChangeText={setPeptideName}
              autoFocus={false}
              data-testid="peptide-name-input"
            />

            <Text style={[styles.inputLabel, { color: t.colors.textSecondary }]}>Notes (Optional)</Text>
            <TextInput
              style={[styles.input, styles.textArea, { backgroundColor: t.colors.glass, color: t.colors.text, borderColor: t.colors.glassBorder }]}
              placeholder="Any notes about this injection..."
              placeholderTextColor={t.colors.textMuted}
              value={injectionNotes}
              onChangeText={setInjectionNotes}
              multiline
              numberOfLines={3}
              data-testid="injection-notes-input"
            />

            <TouchableOpacity
              style={[styles.submitButton, { backgroundColor: t.colors.accent }]}
              onPress={handleLogInjection}
              disabled={isLogging}
              data-testid="submit-log-injection"
            >
              {isLogging ? (
                <ActivityIndicator color="#000" size="small" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={20} color="#000" />
                  <Text style={styles.submitButtonText}>Log Injection</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Add Site Modal */}
      <Modal
        visible={showAddModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowAddModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: t.colors.cardBg }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: t.colors.text }]}>Add Custom Site</Text>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <Ionicons name="close" size={24} color={t.colors.text} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.inputLabel, { color: t.colors.textSecondary }]}>Site Name *</Text>
            <TextInput
              style={[styles.input, { backgroundColor: t.colors.glass, color: t.colors.text, borderColor: t.colors.glassBorder }]}
              placeholder="e.g., Left Calf"
              placeholderTextColor={t.colors.textMuted}
              value={newSiteName}
              onChangeText={setNewSiteName}
              autoFocus={false}
              data-testid="new-site-name-input"
            />

            <Text style={[styles.inputLabel, { color: t.colors.textSecondary }]}>Body Area *</Text>
            <View style={styles.areaSelector}>
              {BODY_AREAS.filter(a => a.id !== 'all').map((area) => (
                <TouchableOpacity
                  key={area.id}
                  style={[
                    styles.areaSelectorItem,
                    { backgroundColor: t.colors.glass, borderColor: t.colors.glassBorder },
                    newSiteArea === area.id && { backgroundColor: area.color + '20', borderColor: area.color }
                  ]}
                  onPress={() => setNewSiteArea(area.id)}
                  data-testid={`select-area-${area.id}`}
                >
                  <Text style={[
                    styles.areaSelectorText,
                    { color: t.colors.textSecondary },
                    newSiteArea === area.id && { color: area.color }
                  ]}>
                    {area.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={[styles.submitButton, { backgroundColor: t.colors.accent }]}
              onPress={handleAddSite}
              disabled={isAdding}
              data-testid="submit-add-site"
            >
              {isAdding ? (
                <ActivityIndicator color="#000" size="small" />
              ) : (
                <>
                  <Ionicons name="add-circle" size={20} color="#000" />
                  <Text style={styles.submitButtonText}>Add Site</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  headerSubtitle: {
    fontSize: 11,
    marginTop: 2,
  },
  addButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  recommendedCard: {
    borderWidth: 1,
    borderRadius: 16,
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
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  recommendedSite: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  recommendedNote: {
    fontSize: 12,
    marginTop: 4,
  },
  quickLogButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  quickLogText: {
    color: '#000',
    fontSize: 14,
    fontWeight: '600',
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1,
    padding: 14,
    borderRadius: 12,
    marginBottom: 20,
  },
  infoText: {
    flex: 1,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  areaTabText: {
    fontSize: 13,
    fontWeight: '500',
  },
  areaCountBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  areaCountText: {
    fontSize: 11,
    fontWeight: '600',
  },
  legendCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 20,
  },
  legendTitle: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1,
    marginBottom: 8,
  },
  legendItems: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendLabel: {
    fontSize: 11,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
  },
  sitesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  emptyState: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    borderRadius: 12,
    borderWidth: 1,
  },
  emptyText: {
    marginTop: 12,
    fontSize: 14,
  },
  siteCard: {
    width: '48%',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
  siteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  areaIndicator: {
    width: 4,
    height: 16,
    borderRadius: 2,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '600',
  },
  siteName: {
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
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  recommendedBadgeText: {
    fontSize: 10,
    fontWeight: '600',
  },
  logButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  logButtonText: {
    fontSize: 12,
    fontWeight: '600',
  },
  historySection: {
    marginTop: 8,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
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
    fontSize: 14,
    fontWeight: '500',
  },
  historySite: {
    fontSize: 12,
    marginTop: 2,
  },
  historyTime: {
    fontSize: 11,
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  selectedSiteInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 12,
    marginBottom: 20,
  },
  selectedSiteName: {
    fontSize: 16,
    fontWeight: '600',
  },
  selectedSiteArea: {
    fontSize: 12,
    marginTop: 2,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    marginBottom: 16,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  areaSelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  areaSelectorItem: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  areaSelectorText: {
    fontSize: 14,
    fontWeight: '500',
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 14,
    marginTop: 8,
  },
  submitButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '700',
  },
});
