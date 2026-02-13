import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Platform,
  KeyboardAvoidingView,
  Modal,
  FlatList,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { theme, useTheme } from '../../src/utils/theme';
import { SyringeVisual } from '../../src/components/SyringeVisual';
import { peptidesAPI } from '../../src/services/api';
import { useAuthStore } from '../../src/store/authStore';
import { Peptide } from '../../src/types';
import { AnimatedCard } from '../../src/utils/animations';

type CalculatorMode = 'reconstitution' | 'dosage';

// Standard peptide vial sizes in mg
const VIAL_SIZES = [1, 2, 5, 10, 15, 20, 30, 50, 100]; // mg
const BAC_VOLUMES = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 10]; // mL
const SYRINGE_SIZES = [0.5, 1] as const;

export default function CalculatorScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const t = useTheme();
  const [mode, setMode] = useState<CalculatorMode>('reconstitution');

  // Peptide dropdown state
  const [peptides, setPeptides] = useState<Peptide[]>([]);
  const [selectedPeptide, setSelectedPeptide] = useState<Peptide | null>(null);
  const [showPeptideModal, setShowPeptideModal] = useState(false);
  const [peptideSearch, setPeptideSearch] = useState('');

  // Reconstitution state
  const [vialSize, setVialSize] = useState<number | null>(5);
  const [customVialSize, setCustomVialSize] = useState('');
  const [showCustomVial, setShowCustomVial] = useState(false);
  const [bacVolume, setBacVolume] = useState<number | null>(2);
  const [customBacVolume, setCustomBacVolume] = useState('');
  const [showCustomBac, setShowCustomBac] = useState(false);

  // Dosage state
  const [desiredDose, setDesiredDose] = useState('');
  const [customConcentration, setCustomConcentration] = useState('');
  const [syringeSize, setSyringeSize] = useState<0.5 | 1>(0.5);

  useEffect(() => {
    loadPeptides();
    loadSyringePreference();
  }, []);

  const loadSyringePreference = async () => {
    try {
      const stored = await AsyncStorage.getItem('syringeSize');
      if (stored === '0.5' || stored === '1') {
        setSyringeSize(parseFloat(stored) as 0.5 | 1);
      }
    } catch (error) {
      console.error('Failed to load syringe preference:', error);
    }
  };

  const loadPeptides = async () => {
    try {
      const data = await peptidesAPI.getAll();
      setPeptides(data);
    } catch (error) {
      console.error('Failed to load peptides:', error);
    }
  };

  // Sort peptides: user's selected first, then interested, then rest
  const sortedPeptides = (() => {
    const userSelected = user?.selected_peptides || [];
    const userInterested = user?.interested_peptides || [];

    return [...peptides].sort((a, b) => {
      const aInSelected = userSelected.includes(a.id);
      const bInSelected = userSelected.includes(b.id);
      const aInInterested = userInterested.includes(a.id);
      const bInInterested = userInterested.includes(b.id);

      if (aInSelected && !bInSelected) return -1;
      if (!aInSelected && bInSelected) return 1;
      if (aInInterested && !bInInterested) return -1;
      if (!aInInterested && bInInterested) return 1;
      return a.name.localeCompare(b.name);
    });
  })();

  const filteredPeptides = peptideSearch
    ? sortedPeptides.filter(p =>
        p.name.toLowerCase().includes(peptideSearch.toLowerCase()) ||
        p.category.toLowerCase().includes(peptideSearch.toLowerCase())
      )
    : sortedPeptides;

  // Get effective vial size (from selection or custom input)
  const effectiveVialSize = showCustomVial
    ? (parseFloat(customVialSize) || 0)
    : (vialSize || 0);

  // Get effective BAC volume (from selection or custom input)
  const effectiveBacVolume = showCustomBac
    ? (parseFloat(customBacVolume) || 0)
    : (bacVolume || 0);

  // Reconstitution calculations — concentration in mcg per mL
  const concentrationPerML = effectiveBacVolume > 0
    ? (effectiveVialSize * 1000) / effectiveBacVolume
    : 0;

  // Dosage calculations — all in mL
  const concentration = customConcentration ? parseFloat(customConcentration) : concentrationPerML;
  const doseValue = parseFloat(desiredDose) || 0;
  const mlToInject = concentration > 0 ? doseValue / concentration : 0;
  const unitsEquivalent = mlToInject * 100; // syringe unit marks (1 unit = 0.01 mL)

  const handleVialSelect = (size: number) => {
    setVialSize(size);
    setShowCustomVial(false);
    setCustomVialSize('');
  };

  const handleCustomVialToggle = () => {
    setShowCustomVial(true);
    setVialSize(null);
  };

  const handleBacSelect = (vol: number) => {
    setBacVolume(vol);
    setShowCustomBac(false);
    setCustomBacVolume('');
  };

  const handleCustomBacToggle = () => {
    setShowCustomBac(true);
    setBacVolume(null);
  };

  const handleSelectPeptide = (peptide: Peptide) => {
    setSelectedPeptide(peptide);
    setShowPeptideModal(false);
    setPeptideSearch('');
  };

  const userSelected = user?.selected_peptides || [];
  const userInterested = user?.interested_peptides || [];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          {/* Peptide Selector Dropdown */}
          <TouchableOpacity
            style={[styles.peptideSelector, { borderColor: t.colors.accent + '40' }]}
            onPress={() => setShowPeptideModal(true)}
          >
            <View style={styles.peptideSelectorLeft}>
              <Ionicons name="flask" size={20} color={t.colors.accent} />
              <View>
                <Text style={styles.peptideSelectorLabel}>Peptide</Text>
                <Text style={styles.peptideSelectorValue}>
                  {selectedPeptide ? selectedPeptide.name : 'Select a peptide...'}
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-down" size={20} color={theme.colors.textSecondary} />
          </TouchableOpacity>

          {/* Selected Peptide Info */}
          {selectedPeptide && (
            <View style={styles.peptideInfoBar}>
              <View style={styles.peptideInfoChip}>
                <Text style={styles.peptideInfoChipText}>{selectedPeptide.category}</Text>
              </View>
              <Text style={styles.peptideInfoDose}>{selectedPeptide.common_dose_range}</Text>
              <Text style={styles.peptideInfoFreq}>{selectedPeptide.frequency}</Text>
            </View>
          )}

          {/* Mode Toggle */}
          <View style={styles.modeToggle}>
            <TouchableOpacity
              style={[styles.modeButton, mode === 'reconstitution' && [styles.modeButtonActive, { backgroundColor: t.colors.accent }]]}
              onPress={() => setMode('reconstitution')}
            >
              <Text style={[styles.modeButtonText, mode === 'reconstitution' && styles.modeButtonTextActive]}>
                Reconstitution
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeButton, mode === 'dosage' && [styles.modeButtonActive, { backgroundColor: t.colors.accent }]]}
              onPress={() => setMode('dosage')}
            >
              <Text style={[styles.modeButtonText, mode === 'dosage' && styles.modeButtonTextActive]}>
                Dosage
              </Text>
            </TouchableOpacity>
          </View>

          {mode === 'reconstitution' ? (
            <>
              {/* Vial Size */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Peptide Vial Size (mg)</Text>
                <View style={styles.optionRow}>
                  {VIAL_SIZES.map((size) => (
                    <TouchableOpacity
                      key={size}
                      style={[styles.optionButton, vialSize === size && !showCustomVial && styles.optionButtonActive]}
                      onPress={() => handleVialSelect(size)}
                    >
                      <Text style={[styles.optionText, vialSize === size && !showCustomVial && styles.optionTextActive]}>
                        {size}mg
                      </Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity
                    style={[styles.optionButton, styles.customButton, showCustomVial && styles.optionButtonActive]}
                    onPress={handleCustomVialToggle}
                  >
                    <Ionicons
                      name="create-outline"
                      size={16}
                      color={showCustomVial ? theme.colors.background : theme.colors.accent}
                    />
                    <Text style={[styles.optionText, showCustomVial && styles.optionTextActive]}>
                      Other
                    </Text>
                  </TouchableOpacity>
                </View>
                {showCustomVial && (
                  <View style={styles.customInputContainer}>
                    <TextInput
                      style={styles.customInput}
                      placeholder="Enter vial size in mg"
                      placeholderTextColor={theme.colors.textMuted}
                      keyboardType="decimal-pad"
                      value={customVialSize}
                      onChangeText={setCustomVialSize}
                    />
                    <Text style={styles.customInputUnit}>mg</Text>
                  </View>
                )}
              </View>

              {/* BAC Water Volume */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>BAC Water Volume (mL)</Text>
                <View style={styles.optionRow}>
                  {BAC_VOLUMES.map((vol) => (
                    <TouchableOpacity
                      key={vol}
                      style={[styles.optionButton, bacVolume === vol && !showCustomBac && styles.optionButtonActive]}
                      onPress={() => handleBacSelect(vol)}
                    >
                      <Text style={[styles.optionText, bacVolume === vol && !showCustomBac && styles.optionTextActive]}>
                        {vol}mL
                      </Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity
                    style={[styles.optionButton, styles.customButton, showCustomBac && styles.optionButtonActive]}
                    onPress={handleCustomBacToggle}
                  >
                    <Ionicons
                      name="create-outline"
                      size={16}
                      color={showCustomBac ? theme.colors.background : theme.colors.accent}
                    />
                    <Text style={[styles.optionText, showCustomBac && styles.optionTextActive]}>
                      Other
                    </Text>
                  </TouchableOpacity>
                </View>
                {showCustomBac && (
                  <View style={styles.customInputContainer}>
                    <TextInput
                      style={styles.customInput}
                      placeholder="Enter BAC water volume in mL"
                      placeholderTextColor={theme.colors.textMuted}
                      keyboardType="decimal-pad"
                      value={customBacVolume}
                      onChangeText={setCustomBacVolume}
                    />
                    <Text style={styles.customInputUnit}>mL</Text>
                  </View>
                )}
              </View>

              {/* Result */}
              {effectiveVialSize > 0 && effectiveBacVolume > 0 && (
                <AnimatedCard delay={0}>
                  <View style={[styles.resultCard, { borderColor: t.colors.accent }]}>
                    <Text style={styles.resultLabel}>Concentration</Text>
                    <Text style={[styles.resultValue, { color: t.colors.accent }]}>
                      {concentrationPerML.toFixed(1)} mcg/mL
                    </Text>
                    <Text style={styles.resultSubtext}>per milliliter of reconstituted solution</Text>
                  </View>
                </AnimatedCard>
              )}

              {effectiveVialSize > 0 && effectiveBacVolume > 0 && (
                <View style={styles.infoCard}>
                  <Ionicons name="information-circle" size={20} color={theme.colors.accent} />
                  <Text style={styles.infoText}>
                    Mix {effectiveBacVolume} mL BAC water with {effectiveVialSize} mg peptide.{'\n'}
                    Concentration: {concentrationPerML.toFixed(1)} mcg/mL.{'\n'}
                    Each 0.01 mL mark = {(concentrationPerML / 100).toFixed(2)} mcg.
                  </Text>
                </View>
              )}
            </>
          ) : (
            <>
              {/* Concentration Input */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Your Concentration (mcg/mL)</Text>
                <TextInput
                  style={styles.input}
                  placeholder={`Default: ${concentrationPerML.toFixed(1)} mcg/mL`}
                  placeholderTextColor={theme.colors.textMuted}
                  keyboardType="decimal-pad"
                  value={customConcentration}
                  onChangeText={setCustomConcentration}
                />
                <Text style={styles.inputHint}>Leave empty to use reconstitution value</Text>
              </View>

              {/* Desired Dose */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Desired Dose (mcg)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter dose in mcg"
                  placeholderTextColor={theme.colors.textMuted}
                  keyboardType="decimal-pad"
                  value={desiredDose}
                  onChangeText={setDesiredDose}
                />
                {selectedPeptide && (
                  <Text style={styles.inputHint}>
                    Typical: {selectedPeptide.common_dose_range}
                  </Text>
                )}
              </View>

              {/* Syringe Size */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Syringe Size</Text>
                <View style={styles.optionRow}>
                  {SYRINGE_SIZES.map((size) => (
                    <TouchableOpacity
                      key={size}
                      style={[styles.optionButton, syringeSize === size && styles.optionButtonActive]}
                      onPress={() => setSyringeSize(size)}
                    >
                      <Text style={[styles.optionText, syringeSize === size && styles.optionTextActive]}>
                        {size}mL
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Syringe Visual */}
              {doseValue > 0 && concentration > 0 && (
                <View style={styles.syringeContainer}>
                  <SyringeVisual
                    syringeSize={syringeSize}
                    drawAmount={mlToInject}
                  />
                </View>
              )}

              {/* Result */}
              {doseValue > 0 && (
                <AnimatedCard delay={0}>
                  <View style={[styles.resultCard, { borderColor: t.colors.accent }]}>
                    <Text style={styles.resultLabel}>Draw Amount</Text>
                    <Text style={[styles.resultValue, { color: t.colors.accent }]}>
                      {mlToInject.toFixed(2)} mL
                    </Text>
                    <Text style={styles.resultSubtext}>
                      {unitsEquivalent.toFixed(1)} units ({(mlToInject * 1000).toFixed(1)} µL)
                    </Text>
                  </View>
                </AnimatedCard>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Peptide Selector Modal */}
      <Modal visible={showPeptideModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Peptide</Text>
              <TouchableOpacity onPress={() => { setShowPeptideModal(false); setPeptideSearch(''); }}>
                <Ionicons name="close" size={24} color={theme.colors.text} />
              </TouchableOpacity>
            </View>

            {/* Search */}
            <View style={styles.modalSearchContainer}>
              <Ionicons name="search" size={18} color={theme.colors.textMuted} />
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Search peptides..."
                placeholderTextColor={theme.colors.textMuted}
                value={peptideSearch}
                onChangeText={setPeptideSearch}
                autoFocus
              />
              {peptideSearch.length > 0 && (
                <TouchableOpacity onPress={() => setPeptideSearch('')}>
                  <Ionicons name="close-circle" size={18} color={theme.colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            {/* Peptide List */}
            <FlatList
              data={filteredPeptides}
              keyExtractor={(item) => item.id}
              style={styles.modalList}
              renderItem={({ item }) => {
                const isUserPeptide = userSelected.includes(item.id);
                const isInterested = userInterested.includes(item.id);
                const isActive = selectedPeptide?.id === item.id;
                return (
                  <TouchableOpacity
                    style={[styles.modalPeptideItem, isActive && styles.modalPeptideItemActive]}
                    onPress={() => handleSelectPeptide(item)}
                  >
                    <View style={styles.modalPeptideLeft}>
                      <Text style={[styles.modalPeptideName, isActive && styles.modalPeptideNameActive]}>
                        {item.name}
                      </Text>
                      <View style={styles.modalPeptideMeta}>
                        <Text style={styles.modalPeptideCategory}>{item.category}</Text>
                        {isUserPeptide && (
                          <View style={styles.myPeptideBadge}>
                            <Text style={styles.myPeptideBadgeText}>Using</Text>
                          </View>
                        )}
                        {isInterested && !isUserPeptide && (
                          <View style={[styles.myPeptideBadge, styles.interestedBadge]}>
                            <Text style={styles.myPeptideBadgeText}>Interested</Text>
                          </View>
                        )}
                      </View>
                    </View>
                    <Text style={styles.modalPeptideDose}>{item.common_dose_range}</Text>
                  </TouchableOpacity>
                );
              }}
              ListFooterComponent={
                <TouchableOpacity
                  style={styles.requestPeptideLink}
                  onPress={() => {
                    setShowPeptideModal(false);
                    router.push('/peptide-request');
                  }}
                >
                  <Ionicons name="add-circle-outline" size={16} color={theme.colors.accent} />
                  <Text style={styles.requestPeptideText}>Request a new peptide</Text>
                </TouchableOpacity>
              }
            />
          </View>
        </View>
      </Modal>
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
  // Peptide Selector at top
  peptideSelector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.colors.accent + '40',
  },
  peptideSelectorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  peptideSelectorLabel: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
  },
  peptideSelectorValue: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: '600',
  },
  peptideInfoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
    paddingHorizontal: theme.spacing.xs,
  },
  peptideInfoChip: {
    backgroundColor: theme.colors.accent + '20',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.sm,
  },
  peptideInfoChipText: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
  },
  peptideInfoDose: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  peptideInfoFreq: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.sm,
  },
  // Mode toggle
  modeToggle: {
    flexDirection: 'row',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: 4,
    marginBottom: theme.spacing.lg,
  },
  modeButton: {
    flex: 1,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.sm,
    alignItems: 'center',
  },
  modeButtonActive: {
    backgroundColor: theme.colors.accent,
  },
  modeButtonText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  modeButtonTextActive: {
    color: theme.colors.background,
  },
  section: {
    marginBottom: theme.spacing.lg,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
    marginBottom: theme.spacing.sm,
  },
  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  optionButton: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    minWidth: 50,
    alignItems: 'center',
  },
  optionButtonActive: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
  optionText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
  },
  optionTextActive: {
    color: theme.colors.background,
    fontWeight: '600',
  },
  customButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderColor: theme.colors.accent,
  },
  customInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: theme.spacing.sm,
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.accent,
    overflow: 'hidden',
  },
  customInput: {
    flex: 1,
    padding: theme.spacing.md,
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
  },
  customInputUnit: {
    paddingHorizontal: theme.spacing.md,
    color: theme.colors.accent,
    fontSize: theme.fontSize.lg,
    fontWeight: '600',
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
  inputHint: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
  },
  resultCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    alignItems: 'center',
    marginTop: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.accent,
  },
  resultLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    marginBottom: theme.spacing.xs,
  },
  resultValue: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.xxxl,
    fontWeight: 'bold',
  },
  resultSubtext: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginTop: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  infoText: {
    flex: 1,
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
  },
  syringeContainer: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    marginTop: theme.spacing.md,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: theme.colors.card,
    borderTopLeftRadius: theme.borderRadius.xl,
    borderTopRightRadius: theme.borderRadius.xl,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  modalTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: '600',
  },
  modalSearchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
    margin: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  modalSearchInput: {
    flex: 1,
    padding: theme.spacing.sm + 2,
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
  },
  modalList: {
    maxHeight: 400,
  },
  modalPeptideItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  modalPeptideItemActive: {
    backgroundColor: theme.colors.accent + '10',
  },
  modalPeptideLeft: {
    flex: 1,
  },
  modalPeptideName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  modalPeptideNameActive: {
    color: theme.colors.accent,
  },
  modalPeptideMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginTop: 2,
  },
  modalPeptideCategory: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.sm,
  },
  modalPeptideDose: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  myPeptideBadge: {
    backgroundColor: theme.colors.accent + '20',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  interestedBadge: {
    backgroundColor: theme.colors.warning + '20',
  },
  myPeptideBadgeText: {
    color: theme.colors.accent,
    fontSize: 10,
    fontWeight: '600',
  },
  requestPeptideLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.md,
    gap: theme.spacing.xs,
    backgroundColor: theme.colors.cardElevated,
  },
  requestPeptideText: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.sm,
  },
});
