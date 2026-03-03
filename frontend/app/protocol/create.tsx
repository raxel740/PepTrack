import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme, useTheme } from '../../src/utils/theme';
import { peptidesAPI, protocolsAPI } from '../../src/services/api';
import { Peptide, ProtocolPeptide } from '../../src/types';
import { scheduleDoseReminder, scheduleNudgeReminder } from '../../src/services/notifications';

const SCHEDULE_OPTIONS = [
  { value: 'daily', label: 'Daily' },
  { value: 'eod', label: 'Every Other Day' },
  { value: '5on2off', label: '5 On / 2 Off' },
  { value: 'weekly', label: 'Weekly' },
];

export default function CreateProtocolScreen() {
  const router = useRouter();
  const t = useTheme();
  const [name, setName] = useState('');
  const [peptides, setPeptides] = useState<Peptide[]>([]);
  const [selectedPeptides, setSelectedPeptides] = useState<ProtocolPeptide[]>([]);
  const [showPeptideSelector, setShowPeptideSelector] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  
  useEffect(() => {
    loadPeptides();
  }, []);
  
  const loadPeptides = async () => {
    try {
      const data = await peptidesAPI.getAll();
      setPeptides(data);
    } catch (error) {
      console.error('Failed to load peptides:', error);
    }
  };
  
  const addPeptide = (peptide: Peptide) => {
    if (selectedPeptides.find(p => p.peptide_id === peptide.id)) {
      Alert.alert('Already Added', 'This peptide is already in your protocol');
      return;
    }
    
    setSelectedPeptides([
      ...selectedPeptides,
      {
        peptide_id: peptide.id,
        peptide_name: peptide.name,
        dose_mcg: 0,
        schedule_type: 'daily',
        reminder_time: '08:00',
      },
    ]);
    setShowPeptideSelector(false);
    setSearchQuery('');
  };
  
  const updatePeptide = (index: number, updates: Partial<ProtocolPeptide>) => {
    const updated = [...selectedPeptides];
    updated[index] = { ...updated[index], ...updates };
    setSelectedPeptides(updated);
  };
  
  const removePeptide = (index: number) => {
    setSelectedPeptides(selectedPeptides.filter((_, i) => i !== index));
  };
  
  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Please enter a protocol name');
      return;
    }
    if (selectedPeptides.length === 0) {
      Alert.alert('Error', 'Please add at least one peptide');
      return;
    }
    
    const invalidDose = selectedPeptides.find(p => !p.dose_mcg || p.dose_mcg <= 0);
    if (invalidDose) {
      Alert.alert('Error', `Please enter a valid dose for ${invalidDose.peptide_name}`);
      return;
    }
    
    setLoading(true);
    try {
      await protocolsAPI.create({
        name: name.trim(),
        peptides: selectedPeptides,
      });
      
      // Schedule notifications for each peptide with reminder time
      if (Platform.OS !== 'web') {
        for (const peptide of selectedPeptides) {
          if (peptide.reminder_time) {
            await scheduleDoseReminder(
              peptide.peptide_name,
              peptide.dose_mcg,
              peptide.reminder_time,
              peptide.schedule_type
            );
            // Also schedule nudge reminder 30 min later
            await scheduleNudgeReminder(
              peptide.peptide_name,
              peptide.dose_mcg,
              peptide.reminder_time
            );
          }
        }
        Alert.alert('Success', 'Protocol created with reminders scheduled!');
      }
      
      router.back();
    } catch (error) {
      Alert.alert('Error', 'Failed to create protocol');
    } finally {
      setLoading(false);
    }
  };
  
  const filteredPeptides = peptides.filter(p =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase())
  );
  
  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
      >
        <ScrollView 
          style={styles.scroll} 
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          {/* Protocol Name */}
          <View style={styles.section}>
            <Text style={styles.label}>Protocol Name</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Morning Stack"
              placeholderTextColor={t.colors.textMuted}
              value={name}
              onChangeText={setName}
            />
          </View>
          
          {/* Selected Peptides */}
          <View style={styles.section}>
            <Text style={styles.label}>Peptides</Text>
            
            {selectedPeptides.map((peptide, index) => (
              <View key={index} style={styles.peptideCard}>
                <View style={styles.peptideHeader}>
                  <Text style={styles.peptideName}>{peptide.peptide_name}</Text>
                  <TouchableOpacity onPress={() => removePeptide(index)}>
                    <Ionicons name="close-circle" size={24} color={t.colors.error} />
                  </TouchableOpacity>
                </View>
                
                <View style={styles.peptideField}>
                  <Text style={styles.fieldLabel}>Dose (mcg)</Text>
                  <TextInput
                    style={styles.fieldInput}
                    placeholder="Enter dose"
                    placeholderTextColor={t.colors.textMuted}
                    keyboardType="decimal-pad"
                    value={peptide.dose_mcg ? peptide.dose_mcg.toString() : ''}
                    onChangeText={(text) => updatePeptide(index, { dose_mcg: parseFloat(text) || 0 })}
                  />
                </View>
                
                <View style={styles.peptideField}>
                  <Text style={styles.fieldLabel}>Schedule</Text>
                  <View style={styles.scheduleOptions}>
                    {SCHEDULE_OPTIONS.map((option) => (
                      <TouchableOpacity
                        key={option.value}
                        style={[
                          styles.scheduleOption,
                          peptide.schedule_type === option.value && styles.scheduleOptionActive,
                        ]}
                        onPress={() => updatePeptide(index, { schedule_type: option.value as any })}
                      >
                        <Text
                          style={[
                            styles.scheduleOptionText,
                            peptide.schedule_type === option.value && styles.scheduleOptionTextActive,
                          ]}
                        >
                          {option.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
                
                <View style={styles.peptideField}>
                  <Text style={styles.fieldLabel}>Reminder Time</Text>
                  <TextInput
                    style={styles.fieldInput}
                    placeholder="HH:MM"
                    placeholderTextColor={t.colors.textMuted}
                    value={peptide.reminder_time}
                    onChangeText={(text) => updatePeptide(index, { reminder_time: text })}
                  />
                </View>
              </View>
            ))}
            
            {/* Add Peptide Button */}
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => setShowPeptideSelector(!showPeptideSelector)}
            >
              <Ionicons name="add" size={24} color={t.colors.accent} />
              <Text style={styles.addButtonText}>Add Peptide</Text>
            </TouchableOpacity>
            
            {/* Peptide Selector */}
            {showPeptideSelector && (
              <View style={styles.selectorContainer}>
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search peptides..."
                  placeholderTextColor={t.colors.textMuted}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
                <ScrollView style={styles.selectorList} nestedScrollEnabled>
                  {filteredPeptides.map((peptide) => (
                    <TouchableOpacity
                      key={peptide.id}
                      style={styles.selectorItem}
                      onPress={() => addPeptide(peptide)}
                    >
                      <Text style={styles.selectorItemName}>{peptide.name}</Text>
                      <Text style={styles.selectorItemDose}>{peptide.common_dose_range}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>
        </ScrollView>
        
        {/* Save Button */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.saveButton, loading && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={loading}
          >
            <Text style={styles.saveButtonText}>
              {loading ? 'Creating...' : 'Create Protocol'}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: theme.spacing.md,
  },
  section: {
    marginBottom: theme.spacing.lg,
  },
  label: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
    marginBottom: theme.spacing.sm,
  },
  input: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  peptideCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  peptideHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  peptideName: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.lg,
    fontWeight: '600',
  },
  peptideField: {
    marginBottom: theme.spacing.md,
  },
  fieldLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginBottom: theme.spacing.xs,
  },
  fieldInput: {
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.borderRadius.sm,
    padding: theme.spacing.sm,
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
  },
  scheduleOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.xs,
  },
  scheduleOption: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.borderRadius.sm,
  },
  scheduleOptionActive: {
    backgroundColor: theme.colors.accent,
  },
  scheduleOptionText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  scheduleOptionTextActive: {
    color: theme.colors.background,
    fontWeight: '600',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.accent,
    borderStyle: 'dashed',
    gap: theme.spacing.sm,
  },
  addButtonText: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  selectorContainer: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    marginTop: theme.spacing.sm,
    overflow: 'hidden',
  },
  searchInput: {
    padding: theme.spacing.md,
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  selectorList: {
    maxHeight: 200,
  },
  selectorItem: {
    padding: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  selectorItemName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
  },
  selectorItemDose: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: 2,
  },
  footer: {
    padding: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  saveButton: {
    backgroundColor: theme.colors.accent,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.lg,
    fontWeight: '600',
  },
});
