import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Modal,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme, useTheme } from '../src/utils/theme';
import { stacksAPI, peptidesAPI, cyclesAPI } from '../src/services/api';

interface Compound {
  peptide_id: string;
  peptide_name: string;
  dose: number;
  unit: string;
}

interface Stack {
  id: string;
  name: string;
  description: string;
  compounds: Compound[];
  created_at: string;
}

interface Peptide {
  id: string;
  name: string;
  category: string;
  common_dose_range: string;
}

export default function StackingPresetsScreen() {
  const router = useRouter();
  const t = useTheme();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stacks, setStacks] = useState<Stack[]>([]);
  const [peptides, setPeptides] = useState<Peptide[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingStack, setEditingStack] = useState<Stack | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [stacksData, peptidesData] = await Promise.all([
        stacksAPI.getAll(),
        peptidesAPI.getAll(),
      ]);
      setStacks(stacksData);
      setPeptides(peptidesData);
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

  const handleDeleteStack = async (stack: Stack) => {
    Alert.alert(
      'Delete Stack',
      `Are you sure you want to delete "${stack.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await stacksAPI.delete(stack.id);
              setStacks(prev => prev.filter(s => s.id !== stack.id));
            } catch (error) {
              Alert.alert('Error', 'Failed to delete stack');
            }
          },
        },
      ]
    );
  };

  const handleApplyToNewCycle = async (stack: Stack) => {
    Alert.alert(
      'Apply Stack',
      `Create a new cycle with the "${stack.name}" stack?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Create Cycle',
          onPress: async () => {
            try {
              // Create a new cycle with the stack compounds
              await cyclesAPI.create({
                name: `${stack.name} Cycle`,
                duration_weeks: 12,
                start_date: new Date().toISOString().split('T')[0],
                compounds: stack.compounds.map(c => ({
                  compound_id: c.peptide_id,
                  compound_name: c.peptide_name,
                  dose_amount: c.dose,
                  dose_unit: c.unit,
                  frequency: 'daily',
                  concentration: 0,
                  start_week: 1,
                  end_week: 12,
                })),
              });
              Alert.alert('Success', 'Cycle created! Go to Protocol → Cycle Builder to view it.');
              router.push('/(tabs)/protocol');
            } catch (error) {
              Alert.alert('Error', 'Failed to create cycle');
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={t.colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={t.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Stacking Presets</Text>
        <TouchableOpacity onPress={() => setShowCreateModal(true)} style={styles.addButton}>
          <Ionicons name="add" size={24} color={t.colors.accent} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.colors.accent} />
        }
      >
        {/* Info Card */}
        <View style={styles.infoCard}>
          <Ionicons name="layers" size={20} color={t.colors.accent} />
          <View style={styles.infoContent}>
            <Text style={styles.infoTitle}>Stacking Presets</Text>
            <Text style={styles.infoText}>
              Save your favorite peptide combinations and quickly apply them to new cycles
            </Text>
          </View>
        </View>

        {/* Stacks List */}
        {stacks.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="layers-outline" size={48} color={t.colors.textMuted} />
            <Text style={styles.emptyTitle}>No Stacks Yet</Text>
            <Text style={styles.emptySubtitle}>
              Create a preset to save your favorite peptide combinations
            </Text>
            <TouchableOpacity
              style={styles.createButton}
              onPress={() => setShowCreateModal(true)}
            >
              <Ionicons name="add" size={18} color={t.colors.background} />
              <Text style={styles.createButtonText}>Create Stack</Text>
            </TouchableOpacity>
          </View>
        ) : (
          stacks.map((stack) => (
            <View key={stack.id} style={styles.stackCard}>
              <View style={styles.stackHeader}>
                <View style={styles.stackTitleRow}>
                  <Text style={styles.stackName}>{stack.name}</Text>
                  <View style={styles.stackActions}>
                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => {
                        setEditingStack(stack);
                        setShowCreateModal(true);
                      }}
                    >
                      <Ionicons name="pencil" size={16} color={t.colors.textSecondary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => handleDeleteStack(stack)}
                    >
                      <Ionicons name="trash-outline" size={16} color={t.colors.error} />
                    </TouchableOpacity>
                  </View>
                </View>
                {stack.description && (
                  <Text style={styles.stackDescription}>{stack.description}</Text>
                )}
              </View>

              {/* Compounds */}
              <View style={styles.compoundsContainer}>
                {stack.compounds.map((compound, index) => (
                  <View key={index} style={styles.compoundChip}>
                    <Text style={styles.compoundName}>{compound.peptide_name}</Text>
                    <Text style={styles.compoundDose}>
                      {compound.dose} {compound.unit}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Apply Button */}
              <TouchableOpacity
                style={styles.applyButton}
                onPress={() => handleApplyToNewCycle(stack)}
              >
                <Ionicons name="flash" size={16} color={t.colors.background} />
                <Text style={styles.applyButtonText}>Apply to New Cycle</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>

      {/* Create/Edit Modal */}
      {showCreateModal && (
        <CreateStackModal
          visible={showCreateModal}
          peptides={peptides}
          editingStack={editingStack}
          onClose={() => {
            setShowCreateModal(false);
            setEditingStack(null);
          }}
          onSaved={() => {
            setShowCreateModal(false);
            setEditingStack(null);
            loadData();
          }}
        />
      )}
    </SafeAreaView>
  );
}

// Create/Edit Stack Modal
function CreateStackModal({
  visible,
  peptides,
  editingStack,
  onClose,
  onSaved,
}: {
  visible: boolean;
  peptides: Peptide[];
  editingStack: Stack | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTheme();
  const [name, setName] = useState(editingStack?.name || '');
  const [description, setDescription] = useState(editingStack?.description || '');
  const [compounds, setCompounds] = useState<Compound[]>(
    editingStack?.compounds || []
  );
  const [saving, setSaving] = useState(false);
  const [showPeptidePicker, setShowPeptidePicker] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredPeptides = peptides.filter(p =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const addCompound = (peptide: Peptide) => {
    // Check if already added
    if (compounds.find(c => c.peptide_id === peptide.id)) {
      Alert.alert('Already Added', 'This peptide is already in the stack');
      return;
    }

    setCompounds([
      ...compounds,
      {
        peptide_id: peptide.id,
        peptide_name: peptide.name,
        dose: 250, // Default dose
        unit: 'mcg',
      },
    ]);
    setShowPeptidePicker(false);
    setSearchQuery('');
  };

  const updateCompoundDose = (index: number, dose: string) => {
    const updated = [...compounds];
    updated[index].dose = parseFloat(dose) || 0;
    setCompounds(updated);
  };

  const updateCompoundUnit = (index: number, unit: string) => {
    const updated = [...compounds];
    updated[index].unit = unit;
    setCompounds(updated);
  };

  const removeCompound = (index: number) => {
    setCompounds(compounds.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Please enter a stack name');
      return;
    }
    if (compounds.length === 0) {
      Alert.alert('Error', 'Please add at least one compound');
      return;
    }

    setSaving(true);
    try {
      const peptides = compounds.map(c => ({
        peptide_id: c.peptide_id,
        peptide_name: c.peptide_name,
        dose_mcg: c.dose,
        frequency: 'daily',
      }));
      const data = {
        name: name.trim(),
        description: description.trim(),
        peptides,
      };

      if (editingStack) {
        await stacksAPI.update(editingStack.id, data);
      } else {
        await stacksAPI.create(data);
      }

      onSaved();
    } catch (error) {
      Alert.alert('Error', 'Failed to save stack');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.modalCancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>
              {editingStack ? 'Edit Stack' : 'Create Stack'}
            </Text>
            <TouchableOpacity onPress={handleSave} disabled={saving}>
              {saving ? (
                <ActivityIndicator size="small" color={t.colors.accent} />
              ) : (
                <Text style={styles.modalSave}>Save</Text>
              )}
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
            {/* Name Input */}
            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>STACK NAME</Text>
              <TextInput
                style={styles.formInput}
                placeholder="e.g., Recovery Stack"
                placeholderTextColor={t.colors.textMuted}
                value={name}
                onChangeText={setName}
              />
            </View>

            {/* Description Input */}
            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>DESCRIPTION (OPTIONAL)</Text>
              <TextInput
                style={[styles.formInput, styles.textArea]}
                placeholder="Describe this stack..."
                placeholderTextColor={t.colors.textMuted}
                value={description}
                onChangeText={setDescription}
                multiline
              />
            </View>

            {/* Compounds Section */}
            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>COMPOUNDS</Text>

              {compounds.map((compound, index) => (
                <View key={index} style={styles.compoundCard}>
                  <View style={styles.compoundCardHeader}>
                    <Text style={styles.compoundCardName}>{compound.peptide_name}</Text>
                    <TouchableOpacity onPress={() => removeCompound(index)}>
                      <Ionicons name="close-circle" size={20} color={t.colors.error} />
                    </TouchableOpacity>
                  </View>
                  <View style={styles.compoundCardRow}>
                    <View style={styles.doseInput}>
                      <Text style={styles.miniLabel}>DOSE</Text>
                      <TextInput
                        style={styles.miniInput}
                        placeholder="250"
                        placeholderTextColor={t.colors.textMuted}
                        keyboardType="numeric"
                        value={String(compound.dose)}
                        onChangeText={(text) => updateCompoundDose(index, text)}
                      />
                    </View>
                    <View style={styles.unitSelector}>
                      <Text style={styles.miniLabel}>UNIT</Text>
                      <View style={styles.unitButtons}>
                        {['mcg', 'mg'].map((unit) => (
                          <TouchableOpacity
                            key={unit}
                            style={[
                              styles.unitButton,
                              compound.unit === unit && styles.unitButtonActive,
                            ]}
                            onPress={() => updateCompoundUnit(index, unit)}
                          >
                            <Text
                              style={[
                                styles.unitButtonText,
                                compound.unit === unit && styles.unitButtonTextActive,
                              ]}
                            >
                              {unit}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  </View>
                </View>
              ))}

              {/* Add Compound Button */}
              <TouchableOpacity
                style={styles.addCompoundButton}
                onPress={() => setShowPeptidePicker(true)}
              >
                <Ionicons name="add" size={18} color={t.colors.accent} />
                <Text style={styles.addCompoundText}>Add Compound</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>

          {/* Peptide Picker */}
          {showPeptidePicker && (
            <View style={styles.pickerOverlay}>
              <View style={styles.pickerContainer}>
                <View style={styles.pickerHeader}>
                  <Text style={styles.pickerTitle}>Select Compound</Text>
                  <TouchableOpacity onPress={() => setShowPeptidePicker(false)}>
                    <Ionicons name="close" size={24} color={t.colors.textSecondary} />
                  </TouchableOpacity>
                </View>
                <View style={styles.searchContainer}>
                  <Ionicons name="search" size={18} color={t.colors.textMuted} />
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search peptides..."
                    placeholderTextColor={t.colors.textMuted}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                  />
                </View>
                <ScrollView style={styles.pickerList}>
                  {filteredPeptides.map((peptide) => (
                    <TouchableOpacity
                      key={peptide.id}
                      style={styles.pickerItem}
                      onPress={() => addCompound(peptide)}
                    >
                      <Text style={styles.pickerItemName}>{peptide.name}</Text>
                      <Text style={styles.pickerItemCategory}>{peptide.category}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  addButton: {
    padding: 4,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    padding: 16,
    marginBottom: 20,
    borderRadius: 12,
  },
  infoContent: {
    flex: 1,
  },
  infoTitle: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  infoText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyTitle: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
  },
  emptySubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.accent,
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginTop: 24,
    borderRadius: 12,
  },
  createButtonText: {
    color: theme.colors.background,
    fontSize: 14,
    fontWeight: '600',
  },
  stackCard: {
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
  },
  stackHeader: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  stackTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stackName: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  stackActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    padding: 4,
  },
  stackDescription: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    marginTop: 6,
  },
  compoundsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    padding: 16,
  },
  compoundChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(0,230,118,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(0,230,118,0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  compoundName: {
    color: theme.colors.accent,
    fontSize: 12,
    fontWeight: '600',
  },
  compoundDose: {
    color: theme.colors.textSecondary,
    fontSize: 11,
  },
  applyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.colors.accent,
    paddingVertical: 12,
  },
  applyButtonText: {
    color: theme.colors.background,
    fontSize: 13,
    fontWeight: '600',
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: theme.colors.background,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    maxHeight: '90%',
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  modalCancel: {
    color: theme.colors.textSecondary,
    fontSize: 14,
  },
  modalTitle: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  modalSave: {
    color: theme.colors.accent,
    fontSize: 14,
    fontWeight: '600',
  },
  modalScroll: {
    flex: 1,
    padding: 16,
  },
  formGroup: {
    marginBottom: 20,
  },
  formLabel: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  formInput: {
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 12,
    padding: 12,
    color: theme.colors.text,
    fontSize: 14,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  compoundCard: {
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  compoundCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  compoundCardName: {
    color: theme.colors.accent,
    fontSize: 13,
    fontWeight: '600',
  },
  compoundCardRow: {
    flexDirection: 'row',
    gap: 12,
  },
  doseInput: {
    flex: 2,
  },
  unitSelector: {
    flex: 1,
  },
  miniLabel: {
    color: theme.colors.textMuted,
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  miniInput: {
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    padding: 8,
    color: theme.colors.text,
    fontSize: 13,
  },
  unitButtons: {
    flexDirection: 'row',
    gap: 4,
  },
  unitButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 12,
  },
  unitButtonActive: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
  unitButtonText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  unitButtonTextActive: {
    color: theme.colors.background,
  },
  addCompoundButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(0,230,118,0.2)',
    borderStyle: 'dashed',
    paddingVertical: 14,
    borderRadius: 12,
  },
  addCompoundText: {
    color: theme.colors.accent,
    fontSize: 13,
    fontWeight: '500',
  },
  // Picker Styles
  pickerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.9)',
  },
  pickerContainer: {
    flex: 1,
    backgroundColor: theme.colors.background,
    marginTop: 60,
  },
  pickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  pickerTitle: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: theme.colors.glass,
    margin: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 12,
  },
  searchInput: {
    flex: 1,
    padding: 10,
    color: theme.colors.text,
    fontSize: 14,
  },
  pickerList: {
    flex: 1,
  },
  pickerItem: {
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  pickerItemName: {
    color: theme.colors.text,
    fontSize: 14,
  },
  pickerItemCategory: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
});
