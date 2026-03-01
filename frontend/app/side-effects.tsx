import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  Alert,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../src/utils/theme';
import { sideEffectsAPI } from '../src/services/api';

interface SideEffect {
  id: string;
  peptide_name?: string;
  effect_type: string;
  severity: number;
  description?: string;
  onset_time: string;
  duration_minutes?: number;
  resolved: boolean;
}

const SEVERITY_COLORS = ['#4CAF50', '#8BC34A', '#FFC107', '#FF9800', '#F44336'];
const SEVERITY_LABELS = ['Minimal', 'Mild', 'Moderate', 'Severe', 'Critical'];

export default function SideEffectsScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [effects, setEffects] = useState<SideEffect[]>([]);
  const [effectTypes, setEffectTypes] = useState<string[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [filter, setFilter] = useState<'all' | 'active' | 'resolved'>('all');

  // Form state
  const [formType, setFormType] = useState('');
  const [formSeverity, setFormSeverity] = useState(1);
  const [formDescription, setFormDescription] = useState('');
  const [formPeptide, setFormPeptide] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [effectsData, typesData] = await Promise.all([
        sideEffectsAPI.getAll(),
        sideEffectsAPI.getTypes(),
      ]);
      setEffects(effectsData || []);
      setEffectTypes(typesData.types || []);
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

  const handleAddEffect = async () => {
    if (!formType) {
      Alert.alert('Error', 'Please select a side effect type');
      return;
    }

    setSaving(true);
    try {
      await sideEffectsAPI.log({
        effect_type: formType,
        severity: formSeverity,
        description: formDescription || undefined,
        peptide_name: formPeptide || undefined,
      });
      setShowAddModal(false);
      resetForm();
      loadData();
    } catch (error) {
      Alert.alert('Error', 'Failed to log side effect');
    } finally {
      setSaving(false);
    }
  };

  const handleResolve = async (effect: SideEffect) => {
    try {
      await sideEffectsAPI.update(effect.id, { resolved: true });
      loadData();
    } catch (error) {
      Alert.alert('Error', 'Failed to update');
    }
  };

  const handleDelete = async (effect: SideEffect) => {
    Alert.alert('Delete', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await sideEffectsAPI.delete(effect.id);
            loadData();
          } catch (error) {
            Alert.alert('Error', 'Failed to delete');
          }
        },
      },
    ]);
  };

  const resetForm = () => {
    setFormType('');
    setFormSeverity(1);
    setFormDescription('');
    setFormPeptide('');
  };

  const filteredEffects = effects.filter((e) => {
    if (filter === 'active') return !e.resolved;
    if (filter === 'resolved') return e.resolved;
    return true;
  });

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  };

  // Calculate stats
  const activeCount = effects.filter(e => !e.resolved).length;
  const avgSeverity = effects.length > 0 
    ? (effects.reduce((sum, e) => sum + e.severity, 0) / effects.length).toFixed(1)
    : '0';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Side Effects</Text>
        <TouchableOpacity onPress={() => setShowAddModal(true)} style={styles.addButton}>
          <Ionicons name="add" size={24} color={theme.colors.accent} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.accent} />}
      >
        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{activeCount}</Text>
            <Text style={styles.statLabel}>Active</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{effects.length}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{avgSeverity}</Text>
            <Text style={styles.statLabel}>Avg Severity</Text>
          </View>
        </View>

        {/* Filter Tabs */}
        <View style={styles.filterRow}>
          {(['all', 'active', 'resolved'] as const).map((f) => (
            <TouchableOpacity
              key={f}
              style={[styles.filterTab, filter === f && styles.filterTabActive]}
              onPress={() => setFilter(f)}
            >
              <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Effects List */}
        {filteredEffects.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="checkmark-circle-outline" size={48} color={theme.colors.success} />
            <Text style={styles.emptyTitle}>No Side Effects</Text>
            <Text style={styles.emptySubtitle}>Track any side effects you experience</Text>
          </View>
        ) : (
          filteredEffects.map((effect) => (
            <View key={effect.id} style={[styles.effectCard, effect.resolved && styles.effectCardResolved]}>
              <View style={styles.effectHeader}>
                <View style={[styles.severityBadge, { backgroundColor: SEVERITY_COLORS[effect.severity - 1] }]}>
                  <Text style={styles.severityText}>{SEVERITY_LABELS[effect.severity - 1]}</Text>
                </View>
                {effect.resolved && (
                  <View style={styles.resolvedBadge}>
                    <Ionicons name="checkmark" size={12} color={theme.colors.success} />
                    <Text style={styles.resolvedText}>Resolved</Text>
                  </View>
                )}
              </View>
              
              <Text style={styles.effectType}>{effect.effect_type}</Text>
              {effect.peptide_name && <Text style={styles.effectPeptide}>{effect.peptide_name}</Text>}
              {effect.description && <Text style={styles.effectDesc}>{effect.description}</Text>}
              <Text style={styles.effectTime}>{formatDate(effect.onset_time)}</Text>

              {!effect.resolved && (
                <View style={styles.effectActions}>
                  <TouchableOpacity style={styles.resolveBtn} onPress={() => handleResolve(effect)}>
                    <Ionicons name="checkmark-circle" size={16} color={theme.colors.success} />
                    <Text style={styles.resolveBtnText}>Resolve</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(effect)}>
                    <Ionicons name="trash-outline" size={16} color={theme.colors.error} />
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ))
        )}
      </ScrollView>

      {/* Add Modal */}
      <Modal visible={showAddModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => { setShowAddModal(false); resetForm(); }}>
                <Text style={styles.modalCancel}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Log Side Effect</Text>
              <TouchableOpacity onPress={handleAddEffect} disabled={saving}>
                <Text style={styles.modalSave}>{saving ? '...' : 'Save'}</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll}>
              <Text style={styles.formLabel}>EFFECT TYPE</Text>
              <View style={styles.typesGrid}>
                {effectTypes.map((type) => (
                  <TouchableOpacity
                    key={type}
                    style={[styles.typeChip, formType === type && styles.typeChipActive]}
                    onPress={() => setFormType(type)}
                  >
                    <Text style={[styles.typeChipText, formType === type && styles.typeChipTextActive]}>
                      {type}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.formLabel}>SEVERITY</Text>
              <View style={styles.severityRow}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <TouchableOpacity
                    key={s}
                    style={[styles.severityBtn, { backgroundColor: formSeverity >= s ? SEVERITY_COLORS[s - 1] : theme.colors.glass }]}
                    onPress={() => setFormSeverity(s)}
                  >
                    <Text style={styles.severityBtnText}>{s}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.severityLabel}>{SEVERITY_LABELS[formSeverity - 1]}</Text>

              <Text style={styles.formLabel}>RELATED PEPTIDE (OPTIONAL)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., BPC-157"
                placeholderTextColor={theme.colors.textMuted}
                value={formPeptide}
                onChangeText={setFormPeptide}
              />

              <Text style={styles.formLabel}>NOTES (OPTIONAL)</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Describe the side effect..."
                placeholderTextColor={theme.colors.textMuted}
                value={formDescription}
                onChangeText={setFormDescription}
                multiline
              />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  backButton: { padding: 4 },
  headerTitle: { color: theme.colors.text, fontSize: 18, fontWeight: 'bold' },
  addButton: { padding: 4 },
  scroll: { flex: 1 },
  scrollContent: { padding: 16 },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  statCard: { flex: 1, backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder, borderRadius: 12, padding: 16, alignItems: 'center' },
  statValue: { color: theme.colors.accent, fontSize: 24, fontWeight: 'bold' },
  statLabel: { color: theme.colors.textSecondary, fontSize: 11, marginTop: 4 },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  filterTab: { flex: 1, paddingVertical: 10, alignItems: 'center', backgroundColor: theme.colors.glass, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.glassBorder },
  filterTabActive: { backgroundColor: theme.colors.accentGlow, borderColor: theme.colors.accent },
  filterText: { color: theme.colors.textSecondary, fontSize: 12, fontWeight: '500' },
  filterTextActive: { color: theme.colors.accent },
  emptyState: { alignItems: 'center', paddingVertical: 48 },
  emptyTitle: { color: theme.colors.text, fontSize: 18, fontWeight: '600', marginTop: 16 },
  emptySubtitle: { color: theme.colors.textSecondary, fontSize: 14, marginTop: 8 },
  effectCard: { backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder, borderRadius: 12, padding: 14, marginBottom: 12 },
  effectCardResolved: { opacity: 0.6 },
  effectHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  severityBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 },
  severityText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  resolvedBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  resolvedText: { color: theme.colors.success, fontSize: 10 },
  effectType: { color: theme.colors.text, fontSize: 16, fontWeight: '600' },
  effectPeptide: { color: theme.colors.accent, fontSize: 12, marginTop: 2 },
  effectDesc: { color: theme.colors.textSecondary, fontSize: 13, marginTop: 6 },
  effectTime: { color: theme.colors.textMuted, fontSize: 11, marginTop: 8 },
  effectActions: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.colors.divider },
  resolveBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  resolveBtnText: { color: theme.colors.success, fontSize: 13 },
  deleteBtn: { marginLeft: 'auto' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: theme.colors.background, borderTopLeftRadius: 4, borderTopRightRadius: 4, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  modalCancel: { color: theme.colors.textSecondary, fontSize: 14 },
  modalTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '600' },
  modalSave: { color: theme.colors.accent, fontSize: 14, fontWeight: '600' },
  modalScroll: { padding: 16 },
  formLabel: { color: theme.colors.textSecondary, fontSize: 10, fontWeight: '700', letterSpacing: 1.5, marginBottom: 8, marginTop: 16 },
  typesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeChip: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: theme.colors.glass, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.glassBorder },
  typeChipActive: { backgroundColor: theme.colors.accentGlow, borderColor: theme.colors.accent },
  typeChipText: { color: theme.colors.textSecondary, fontSize: 12 },
  typeChipTextActive: { color: theme.colors.accent },
  severityRow: { flexDirection: 'row', gap: 8 },
  severityBtn: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 12 },
  severityBtnText: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  severityLabel: { color: theme.colors.textSecondary, fontSize: 12, textAlign: 'center', marginTop: 8 },
  input: { backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder, borderRadius: 12, padding: 12, color: theme.colors.text, fontSize: 14 },
  textArea: { height: 80, textAlignVertical: 'top' },
});
