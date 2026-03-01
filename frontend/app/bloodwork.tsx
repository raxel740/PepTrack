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
import { bloodworkAPI } from '../src/services/api';

interface BloodMarker {
  name: string;
  value: number;
  unit: string;
  reference_range?: string;
  status?: 'normal' | 'low' | 'high';
}

interface BloodWorkResult {
  id: string;
  test_date: string;
  lab_name?: string;
  markers: BloodMarker[];
  notes?: string;
}

export default function BloodWorkScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [results, setResults] = useState<BloodWorkResult[]>([]);
  const [commonMarkers, setCommonMarkers] = useState<any[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedResult, setSelectedResult] = useState<BloodWorkResult | null>(null);

  // Form state
  const [formDate, setFormDate] = useState(new Date().toISOString().split('T')[0]);
  const [formLab, setFormLab] = useState('');
  const [formMarkers, setFormMarkers] = useState<BloodMarker[]>([]);
  const [formNotes, setFormNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [showMarkerPicker, setShowMarkerPicker] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [resultsData, markersData] = await Promise.all([
        bloodworkAPI.getAll(),
        bloodworkAPI.getMarkers(),
      ]);
      setResults(resultsData || []);
      setCommonMarkers(markersData.markers || []);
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

  const addMarkerToForm = (marker: any) => {
    if (formMarkers.find(m => m.name === marker.name)) {
      Alert.alert('Already Added', 'This marker is already in your list');
      return;
    }
    setFormMarkers([...formMarkers, {
      name: marker.name,
      value: 0,
      unit: marker.unit,
      reference_range: marker.reference_range,
    }]);
    setShowMarkerPicker(false);
  };

  const updateMarkerValue = (index: number, value: string) => {
    const updated = [...formMarkers];
    updated[index].value = parseFloat(value) || 0;
    setFormMarkers(updated);
  };

  const removeMarker = (index: number) => {
    setFormMarkers(formMarkers.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (formMarkers.length === 0) {
      Alert.alert('Error', 'Please add at least one marker');
      return;
    }

    setSaving(true);
    try {
      await bloodworkAPI.add({
        test_date: formDate,
        lab_name: formLab || undefined,
        markers: formMarkers,
        notes: formNotes || undefined,
      });
      setShowAddModal(false);
      resetForm();
      loadData();
    } catch (error) {
      Alert.alert('Error', 'Failed to save blood work');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (result: BloodWorkResult) => {
    Alert.alert('Delete', 'Are you sure you want to delete this result?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await bloodworkAPI.delete(result.id);
            setSelectedResult(null);
            loadData();
          } catch (error) {
            Alert.alert('Error', 'Failed to delete');
          }
        },
      },
    ]);
  };

  const resetForm = () => {
    setFormDate(new Date().toISOString().split('T')[0]);
    setFormLab('');
    setFormMarkers([]);
    setFormNotes('');
  };

  const getMarkerStatus = (marker: BloodMarker): 'normal' | 'low' | 'high' => {
    if (!marker.reference_range) return 'normal';
    const range = marker.reference_range;
    
    if (range.startsWith('<')) {
      const max = parseFloat(range.slice(1));
      return marker.value > max ? 'high' : 'normal';
    }
    if (range.startsWith('>')) {
      const min = parseFloat(range.slice(1));
      return marker.value < min ? 'low' : 'normal';
    }
    
    const parts = range.split('-');
    if (parts.length === 2) {
      const min = parseFloat(parts[0]);
      const max = parseFloat(parts[1]);
      if (marker.value < min) return 'low';
      if (marker.value > max) return 'high';
    }
    return 'normal';
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const STATUS_COLORS = {
    normal: theme.colors.success,
    low: theme.colors.warning,
    high: theme.colors.error,
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Blood Work</Text>
        <TouchableOpacity onPress={() => setShowAddModal(true)} style={styles.addButton}>
          <Ionicons name="add" size={24} color={theme.colors.accent} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.accent} />}
      >
        {/* Info Card */}
        <View style={styles.infoCard}>
          <Ionicons name="flask" size={18} color={theme.colors.accent} />
          <Text style={styles.infoText}>
            Track your blood work results over time to monitor the effects of your protocol.
          </Text>
        </View>

        {/* Results List */}
        {results.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="document-text-outline" size={48} color={theme.colors.textMuted} />
            <Text style={styles.emptyTitle}>No Blood Work Yet</Text>
            <Text style={styles.emptySubtitle}>Add your lab results to track trends</Text>
            <TouchableOpacity style={styles.addBtn} onPress={() => setShowAddModal(true)}>
              <Ionicons name="add" size={18} color={theme.colors.background} />
              <Text style={styles.addBtnText}>Add Results</Text>
            </TouchableOpacity>
          </View>
        ) : (
          results.map((result) => (
            <TouchableOpacity
              key={result.id}
              style={styles.resultCard}
              onPress={() => setSelectedResult(result)}
              activeOpacity={0.7}
            >
              <View style={styles.resultHeader}>
                <Text style={styles.resultDate}>{formatDate(result.test_date)}</Text>
                {result.lab_name && <Text style={styles.resultLab}>{result.lab_name}</Text>}
              </View>
              
              <View style={styles.markersPreview}>
                {result.markers.slice(0, 4).map((marker, idx) => {
                  const status = getMarkerStatus(marker);
                  return (
                    <View key={idx} style={styles.markerPreview}>
                      <View style={[styles.markerDot, { backgroundColor: STATUS_COLORS[status] }]} />
                      <Text style={styles.markerName} numberOfLines={1}>{marker.name}</Text>
                      <Text style={styles.markerValue}>{marker.value}</Text>
                    </View>
                  );
                })}
                {result.markers.length > 4 && (
                  <Text style={styles.moreMarkers}>+{result.markers.length - 4} more</Text>
                )}
              </View>
            </TouchableOpacity>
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
              <Text style={styles.modalTitle}>Add Blood Work</Text>
              <TouchableOpacity onPress={handleSave} disabled={saving}>
                <Text style={styles.modalSave}>{saving ? '...' : 'Save'}</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll}>
              <Text style={styles.formLabel}>TEST DATE</Text>
              <TextInput
                style={styles.input}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={theme.colors.textMuted}
                value={formDate}
                onChangeText={setFormDate}
              />

              <Text style={styles.formLabel}>LAB NAME (OPTIONAL)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., Quest Diagnostics"
                placeholderTextColor={theme.colors.textMuted}
                value={formLab}
                onChangeText={setFormLab}
              />

              <Text style={styles.formLabel}>MARKERS</Text>
              {formMarkers.map((marker, idx) => (
                <View key={idx} style={styles.markerCard}>
                  <View style={styles.markerCardHeader}>
                    <Text style={styles.markerCardName}>{marker.name}</Text>
                    <TouchableOpacity onPress={() => removeMarker(idx)}>
                      <Ionicons name="close-circle" size={20} color={theme.colors.error} />
                    </TouchableOpacity>
                  </View>
                  <View style={styles.markerCardRow}>
                    <TextInput
                      style={[styles.input, styles.markerInput]}
                      placeholder="Value"
                      placeholderTextColor={theme.colors.textMuted}
                      keyboardType="numeric"
                      value={marker.value ? String(marker.value) : ''}
                      onChangeText={(text) => updateMarkerValue(idx, text)}
                    />
                    <Text style={styles.markerUnit}>{marker.unit}</Text>
                  </View>
                  {marker.reference_range && (
                    <Text style={styles.markerRef}>Ref: {marker.reference_range}</Text>
                  )}
                </View>
              ))}

              <TouchableOpacity style={styles.addMarkerBtn} onPress={() => setShowMarkerPicker(true)}>
                <Ionicons name="add" size={18} color={theme.colors.accent} />
                <Text style={styles.addMarkerText}>Add Marker</Text>
              </TouchableOpacity>

              <Text style={styles.formLabel}>NOTES (OPTIONAL)</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Any notes about this test..."
                placeholderTextColor={theme.colors.textMuted}
                value={formNotes}
                onChangeText={setFormNotes}
                multiline
              />
            </ScrollView>

            {/* Marker Picker */}
            {showMarkerPicker && (
              <View style={styles.pickerOverlay}>
                <View style={styles.pickerContent}>
                  <View style={styles.pickerHeader}>
                    <Text style={styles.pickerTitle}>Select Marker</Text>
                    <TouchableOpacity onPress={() => setShowMarkerPicker(false)}>
                      <Ionicons name="close" size={24} color={theme.colors.textSecondary} />
                    </TouchableOpacity>
                  </View>
                  <ScrollView style={styles.pickerList}>
                    {commonMarkers.map((marker, idx) => (
                      <TouchableOpacity
                        key={idx}
                        style={styles.pickerItem}
                        onPress={() => addMarkerToForm(marker)}
                      >
                        <Text style={styles.pickerItemName}>{marker.name}</Text>
                        <Text style={styles.pickerItemUnit}>{marker.unit}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Detail Modal */}
      {selectedResult && (
        <Modal visible={!!selectedResult} animationType="slide" transparent>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <TouchableOpacity onPress={() => setSelectedResult(null)}>
                  <Ionicons name="close" size={24} color={theme.colors.textSecondary} />
                </TouchableOpacity>
                <Text style={styles.modalTitle}>{formatDate(selectedResult.test_date)}</Text>
                <TouchableOpacity onPress={() => handleDelete(selectedResult)}>
                  <Ionicons name="trash-outline" size={22} color={theme.colors.error} />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalScroll}>
                {selectedResult.lab_name && (
                  <Text style={styles.detailLab}>{selectedResult.lab_name}</Text>
                )}

                {selectedResult.markers.map((marker, idx) => {
                  const status = getMarkerStatus(marker);
                  return (
                    <View key={idx} style={styles.detailMarker}>
                      <View style={styles.detailMarkerHeader}>
                        <Text style={styles.detailMarkerName}>{marker.name}</Text>
                        <View style={[styles.statusBadge, { backgroundColor: STATUS_COLORS[status] + '20' }]}>
                          <Text style={[styles.statusText, { color: STATUS_COLORS[status] }]}>
                            {status.toUpperCase()}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.detailMarkerValue}>
                        <Text style={[styles.detailValue, { color: STATUS_COLORS[status] }]}>
                          {marker.value}
                        </Text>
                        <Text style={styles.detailUnit}>{marker.unit}</Text>
                      </View>
                      {marker.reference_range && (
                        <Text style={styles.detailRef}>Reference: {marker.reference_range}</Text>
                      )}
                    </View>
                  );
                })}

                {selectedResult.notes && (
                  <View style={styles.detailNotes}>
                    <Text style={styles.detailNotesLabel}>Notes</Text>
                    <Text style={styles.detailNotesText}>{selectedResult.notes}</Text>
                  </View>
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}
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
  infoCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder, padding: 14, borderRadius: 12, marginBottom: 20 },
  infoText: { flex: 1, color: theme.colors.textSecondary, fontSize: 12, lineHeight: 18 },
  emptyState: { alignItems: 'center', paddingVertical: 48 },
  emptyTitle: { color: theme.colors.text, fontSize: 18, fontWeight: '600', marginTop: 16 },
  emptySubtitle: { color: theme.colors.textSecondary, fontSize: 14, marginTop: 8 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.colors.accent, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12, marginTop: 20 },
  addBtnText: { color: theme.colors.background, fontSize: 14, fontWeight: '600' },
  resultCard: { backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder, borderRadius: 12, padding: 14, marginBottom: 12 },
  resultHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  resultDate: { color: theme.colors.text, fontSize: 16, fontWeight: '600' },
  resultLab: { color: theme.colors.textSecondary, fontSize: 12 },
  markersPreview: { gap: 8 },
  markerPreview: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  markerDot: { width: 8, height: 8, borderRadius: 4 },
  markerName: { flex: 1, color: theme.colors.textSecondary, fontSize: 13 },
  markerValue: { color: theme.colors.text, fontSize: 13, fontWeight: '500' },
  moreMarkers: { color: theme.colors.textMuted, fontSize: 12, marginTop: 4 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: theme.colors.background, borderTopLeftRadius: 4, borderTopRightRadius: 4, maxHeight: '90%', flex: 1 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  modalCancel: { color: theme.colors.textSecondary, fontSize: 14 },
  modalTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '600' },
  modalSave: { color: theme.colors.accent, fontSize: 14, fontWeight: '600' },
  modalScroll: { flex: 1, padding: 16 },
  formLabel: { color: theme.colors.textSecondary, fontSize: 10, fontWeight: '700', letterSpacing: 1.5, marginBottom: 8, marginTop: 16 },
  input: { backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder, borderRadius: 12, padding: 12, color: theme.colors.text, fontSize: 14 },
  textArea: { height: 80, textAlignVertical: 'top' },
  markerCard: { backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder, borderRadius: 12, padding: 12, marginBottom: 8 },
  markerCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  markerCardName: { color: theme.colors.accent, fontSize: 13, fontWeight: '600' },
  markerCardRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  markerInput: { flex: 1 },
  markerUnit: { color: theme.colors.textSecondary, fontSize: 13 },
  markerRef: { color: theme.colors.textMuted, fontSize: 11, marginTop: 6 },
  addMarkerBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderColor: theme.colors.accent, borderStyle: 'dashed', paddingVertical: 14, borderRadius: 12 },
  addMarkerText: { color: theme.colors.accent, fontSize: 13 },
  pickerOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.9)' },
  pickerContent: { flex: 1, backgroundColor: theme.colors.background, marginTop: 60 },
  pickerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  pickerTitle: { color: theme.colors.text, fontSize: 16, fontWeight: '600' },
  pickerList: { flex: 1 },
  pickerItem: { padding: 14, borderBottomWidth: 1, borderBottomColor: theme.colors.divider, flexDirection: 'row', justifyContent: 'space-between' },
  pickerItemName: { color: theme.colors.text, fontSize: 14 },
  pickerItemUnit: { color: theme.colors.textSecondary, fontSize: 12 },
  detailLab: { color: theme.colors.textSecondary, fontSize: 14, marginBottom: 16 },
  detailMarker: { backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder, borderRadius: 12, padding: 14, marginBottom: 10 },
  detailMarkerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  detailMarkerName: { color: theme.colors.text, fontSize: 14, fontWeight: '500' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 12 },
  statusText: { fontSize: 10, fontWeight: '700' },
  detailMarkerValue: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  detailValue: { fontSize: 24, fontWeight: 'bold' },
  detailUnit: { color: theme.colors.textSecondary, fontSize: 14 },
  detailRef: { color: theme.colors.textMuted, fontSize: 11, marginTop: 6 },
  detailNotes: { marginTop: 16, padding: 14, backgroundColor: theme.colors.glass, borderRadius: 12 },
  detailNotesLabel: { color: theme.colors.textSecondary, fontSize: 10, fontWeight: '700', marginBottom: 6 },
  detailNotesText: { color: theme.colors.text, fontSize: 13, lineHeight: 20 },
});
