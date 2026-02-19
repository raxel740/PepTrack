import React, { useState, useEffect, useRef, useMemo } from 'react';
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
  SectionList,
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

const VIAL_SIZES = [1, 2, 5, 10, 15, 20, 30, 50, 100];
const BAC_VOLUMES = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 10];
const SYRINGE_SIZES = [0.5, 1] as const;

// Parse quick dose presets from common_dose_range string
function parseQuickDoses(range: string): number[] {
  if (!range) return [];
  const nums = range.match(/[\d.]+/g)?.map(Number).filter(n => n > 0 && n < 50000) || [];
  if (nums.length === 0) return [];
  if (nums.length === 1) return [nums[0]];
  const min = nums[0];
  const max = nums[1];
  if (min === max) return [min];
  const mid = Math.round((min + max) / 2);
  if (max - min <= min * 0.2) return [min, max];
  return [min, mid, max];
}

export default function CalculatorScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const t = useTheme();
  const scrollRef = useRef<ScrollView>(null);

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

  const inputPositions = useRef<Record<string, number>>({});

  useEffect(() => { loadPeptides(); loadSyringePreference(); }, []);

  const loadSyringePreference = async () => {
    try {
      const stored = await AsyncStorage.getItem('syringeSize');
      if (stored === '0.5' || stored === '1') setSyringeSize(parseFloat(stored) as 0.5 | 1);
    } catch {}
  };

  const loadPeptides = async () => {
    try { setPeptides(await peptidesAPI.getAll()); } catch {}
  };

  // Derived state
  const isOilBased = selectedPeptide?.category === 'Oil-Based Injectable';
  const doseUnit = selectedPeptide?.dose_unit || 'mcg';

  // Sort peptides for modal
  const sortedPeptides = useMemo(() => {
    const userSelected = user?.selected_peptides || [];
    const userInterested = user?.interested_peptides || [];
    return [...peptides].sort((a, b) => {
      const aS = userSelected.includes(a.id); const bS = userSelected.includes(b.id);
      const aI = userInterested.includes(a.id); const bI = userInterested.includes(b.id);
      if (aS && !bS) return -1; if (!aS && bS) return 1;
      if (aI && !bI) return -1; if (!aI && bI) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [peptides, user]);

  const filteredPeptides = peptideSearch
    ? sortedPeptides.filter(p => p.name.toLowerCase().includes(peptideSearch.toLowerCase()) || p.category.toLowerCase().includes(peptideSearch.toLowerCase()))
    : sortedPeptides;

  // Split into sections for modal
  const modalSections = useMemo(() => {
    const regular = filteredPeptides.filter(p => p.category !== 'Oil-Based Injectable');
    const oilBased = filteredPeptides.filter(p => p.category === 'Oil-Based Injectable');
    const sections: { title: string; data: Peptide[] }[] = [];
    if (regular.length > 0) sections.push({ title: 'Peptides', data: regular });
    if (oilBased.length > 0) sections.push({ title: 'Oil-Based Injectables', data: oilBased });
    return sections;
  }, [filteredPeptides]);

  // Quick dose presets
  const quickDoses = useMemo(() => {
    if (!selectedPeptide) return [];
    return parseQuickDoses(selectedPeptide.common_dose_range);
  }, [selectedPeptide]);

  // Effective values
  const effectiveVialSize = showCustomVial ? (parseFloat(customVialSize) || 0) : (vialSize || 0);
  const effectiveBacVolume = showCustomBac ? (parseFloat(customBacVolume) || 0) : (bacVolume || 0);

  // Calculations
  const concentrationPerML = effectiveBacVolume > 0 ? (effectiveVialSize * 1000) / effectiveBacVolume : 0;

  // For oil-based: concentration is in mg/mL (from typical_concentration or user input)
  // For peptides: concentration is in mcg/mL (from reconstitution or user input)
  let activeConcentration: number;
  if (isOilBased) {
    activeConcentration = customConcentration
      ? parseFloat(customConcentration)
      : (selectedPeptide?.typical_concentration || 0);
  } else {
    activeConcentration = customConcentration
      ? parseFloat(customConcentration)
      : concentrationPerML;
  }

  const doseValue = parseFloat(desiredDose) || 0;
  const mlToInject = activeConcentration > 0 ? doseValue / activeConcentration : 0;
  const unitsEquivalent = mlToInject * 100;

  const handleVialSelect = (size: number) => { setVialSize(size); setShowCustomVial(false); setCustomVialSize(''); };
  const handleCustomVialToggle = () => { setShowCustomVial(true); setVialSize(null); };
  const handleBacSelect = (vol: number) => { setBacVolume(vol); setShowCustomBac(false); setCustomBacVolume(''); };
  const handleCustomBacToggle = () => { setShowCustomBac(true); setBacVolume(null); };
  const handleSelectPeptide = (peptide: Peptide) => {
    setSelectedPeptide(peptide);
    setShowPeptideModal(false);
    setPeptideSearch('');
    setDesiredDose('');
    setCustomConcentration('');
  };

  const scrollToInput = (key: string) => {
    const y = inputPositions.current[key];
    if (y !== undefined && scrollRef.current) {
      scrollRef.current.scrollTo({ y: Math.max(0, y - 120), animated: true });
    }
  };

  const userSelected = user?.selected_peptides || [];
  const userInterested = user?.interested_peptides || [];
  const hasReconstitution = effectiveVialSize > 0 && effectiveBacVolume > 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          {/* Peptide Selector */}
          <TouchableOpacity
            style={[styles.peptideSelector, { borderColor: t.colors.accent + '40' }]}
            onPress={() => setShowPeptideModal(true)}
            data-testid="peptide-selector"
          >
            <View style={styles.peptideSelectorLeft}>
              <Ionicons name="flask" size={20} color={t.colors.accent} />
              <View>
                <Text style={styles.peptideSelectorLabel}>
                  {isOilBased ? 'Compound' : 'Peptide'}
                </Text>
                <Text style={styles.peptideSelectorValue}>
                  {selectedPeptide ? selectedPeptide.name : 'Select a compound...'}
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-down" size={20} color={theme.colors.textSecondary} />
          </TouchableOpacity>

          {selectedPeptide && (
            <View style={styles.peptideInfoBar}>
              <View style={[styles.peptideInfoChip, isOilBased && { backgroundColor: theme.colors.warning + '20' }]}>
                <Text style={[styles.peptideInfoChipText, isOilBased && { color: theme.colors.warning }]}>
                  {selectedPeptide.category}
                </Text>
              </View>
              <Text style={styles.peptideInfoDose}>{selectedPeptide.common_dose_range}</Text>
              <Text style={styles.peptideInfoFreq}>{selectedPeptide.frequency}</Text>
            </View>
          )}

          {/* ═══ RECONSTITUTION SECTION (peptides only) ═══ */}
          {!isOilBased && (
            <>
              <View style={styles.sectionHeader}>
                <Ionicons name="beaker-outline" size={18} color={t.colors.accent} />
                <Text style={[styles.sectionHeaderText, { color: t.colors.accent }]}>Reconstitution</Text>
              </View>

              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Peptide Vial Size (mg)</Text>
                <View style={styles.optionRow}>
                  {VIAL_SIZES.map((size) => (
                    <TouchableOpacity key={size} style={[styles.optionButton, vialSize === size && !showCustomVial && styles.optionButtonActive]} onPress={() => handleVialSelect(size)} data-testid={`vial-size-${size}`}>
                      <Text style={[styles.optionText, vialSize === size && !showCustomVial && styles.optionTextActive]}>{size}mg</Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity style={[styles.optionButton, styles.customButton, showCustomVial && styles.optionButtonActive]} onPress={handleCustomVialToggle}>
                    <Ionicons name="create-outline" size={16} color={showCustomVial ? theme.colors.background : theme.colors.accent} />
                    <Text style={[styles.optionText, showCustomVial && styles.optionTextActive]}>Other</Text>
                  </TouchableOpacity>
                </View>
                {showCustomVial && (
                  <View style={styles.customInputContainer} onLayout={(e) => { inputPositions.current['customVial'] = e.nativeEvent.layout.y; }}>
                    <TextInput style={styles.customInput} placeholder="Enter vial size in mg" placeholderTextColor={theme.colors.textMuted} keyboardType="decimal-pad" value={customVialSize} onChangeText={setCustomVialSize} onFocus={() => scrollToInput('customVial')} />
                    <Text style={styles.customInputUnit}>mg</Text>
                  </View>
                )}
              </View>

              <View style={styles.section}>
                <Text style={styles.sectionTitle}>BAC Water Volume (mL)</Text>
                <View style={styles.optionRow}>
                  {BAC_VOLUMES.map((vol) => (
                    <TouchableOpacity key={vol} style={[styles.optionButton, bacVolume === vol && !showCustomBac && styles.optionButtonActive]} onPress={() => handleBacSelect(vol)} data-testid={`bac-volume-${vol}`}>
                      <Text style={[styles.optionText, bacVolume === vol && !showCustomBac && styles.optionTextActive]}>{vol}mL</Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity style={[styles.optionButton, styles.customButton, showCustomBac && styles.optionButtonActive]} onPress={handleCustomBacToggle}>
                    <Ionicons name="create-outline" size={16} color={showCustomBac ? theme.colors.background : theme.colors.accent} />
                    <Text style={[styles.optionText, showCustomBac && styles.optionTextActive]}>Other</Text>
                  </TouchableOpacity>
                </View>
                {showCustomBac && (
                  <View style={styles.customInputContainer} onLayout={(e) => { inputPositions.current['customBac'] = e.nativeEvent.layout.y; }}>
                    <TextInput style={styles.customInput} placeholder="Enter BAC water volume in mL" placeholderTextColor={theme.colors.textMuted} keyboardType="decimal-pad" value={customBacVolume} onChangeText={setCustomBacVolume} onFocus={() => scrollToInput('customBac')} />
                    <Text style={styles.customInputUnit}>mL</Text>
                  </View>
                )}
              </View>

              {hasReconstitution && (
                <View style={[styles.concentrationBar, { borderColor: t.colors.accent + '30' }]}>
                  <View style={styles.concentrationBarLeft}>
                    <Text style={styles.concentrationBarLabel}>Concentration</Text>
                    <Text style={[styles.concentrationBarValue, { color: t.colors.accent }]}>{concentrationPerML.toFixed(1)} mcg/mL</Text>
                  </View>
                  <View style={styles.concentrationBarRight}>
                    <Text style={styles.concentrationBarSub}>Each 0.01 mL = {(concentrationPerML / 100).toFixed(2)} mcg</Text>
                  </View>
                </View>
              )}
            </>
          )}

          {/* ═══ DOSAGE SECTION ═══ */}
          <View style={[styles.sectionHeader, !isOilBased && { marginTop: theme.spacing.md }]}>
            <Ionicons name="eyedrop-outline" size={18} color={t.colors.accent} />
            <Text style={[styles.sectionHeaderText, { color: t.colors.accent }]}>Dosage</Text>
          </View>

          {/* Concentration Input */}
          <View style={styles.section} onLayout={(e) => { inputPositions.current['concentration'] = e.nativeEvent.layout.y; }}>
            <Text style={styles.sectionTitle}>
              {isOilBased ? 'Vial Concentration (mg/mL)' : hasReconstitution ? 'Concentration Override (mcg/mL)' : 'Concentration (mcg/mL)'}
            </Text>
            <TextInput
              style={styles.input}
              placeholder={
                isOilBased
                  ? `Typical: ${selectedPeptide?.typical_concentration || 250} mg/mL`
                  : hasReconstitution
                    ? `Using: ${concentrationPerML.toFixed(1)} mcg/mL`
                    : 'Enter your concentration'
              }
              placeholderTextColor={theme.colors.textMuted}
              keyboardType="decimal-pad"
              value={customConcentration}
              onChangeText={setCustomConcentration}
              onFocus={() => scrollToInput('concentration')}
              data-testid="concentration-input"
            />
            <Text style={styles.inputHint}>
              {isOilBased
                ? 'Check your vial label for concentration'
                : hasReconstitution
                  ? 'Leave empty to use calculated value above'
                  : 'Set vial size & BAC water above, or enter manually'}
            </Text>
          </View>

          {/* Desired Dose + Quick Presets */}
          <View style={styles.section} onLayout={(e) => { inputPositions.current['dose'] = e.nativeEvent.layout.y; }}>
            <Text style={styles.sectionTitle}>
              Desired Dose ({isOilBased ? 'mg' : 'mcg'})
            </Text>
            <TextInput
              style={styles.input}
              placeholder={`Enter dose in ${isOilBased ? 'mg' : 'mcg'}`}
              placeholderTextColor={theme.colors.textMuted}
              keyboardType="decimal-pad"
              value={desiredDose}
              onChangeText={setDesiredDose}
              onFocus={() => scrollToInput('dose')}
              data-testid="desired-dose-input"
            />
            {selectedPeptide && (
              <Text style={styles.inputHint}>Typical: {selectedPeptide.common_dose_range}</Text>
            )}

            {/* Quick Dose Presets */}
            {quickDoses.length > 0 && (
              <View style={styles.quickDoseRow}>
                <Text style={styles.quickDoseLabel}>Quick:</Text>
                {quickDoses.map((dose) => (
                  <TouchableOpacity
                    key={dose}
                    style={[styles.quickDoseButton, parseFloat(desiredDose) === dose && styles.quickDoseButtonActive]}
                    onPress={() => setDesiredDose(String(dose))}
                    data-testid={`quick-dose-${dose}`}
                  >
                    <Text style={[styles.quickDoseText, parseFloat(desiredDose) === dose && styles.quickDoseTextActive]}>
                      {dose}{isOilBased ? 'mg' : 'mcg'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          {/* Syringe Size */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Syringe Size</Text>
            <View style={styles.optionRow}>
              {SYRINGE_SIZES.map((size) => (
                <TouchableOpacity key={size} style={[styles.optionButton, syringeSize === size && styles.optionButtonActive]} onPress={() => setSyringeSize(size)} data-testid={`syringe-size-${size}`}>
                  <Text style={[styles.optionText, syringeSize === size && styles.optionTextActive]}>{size}mL</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* ═══ RESULTS ═══ */}
          {doseValue > 0 && activeConcentration > 0 && (
            <>
              <View style={styles.syringeContainer} data-testid="syringe-visual-container">
                <SyringeVisual syringeSize={syringeSize} drawAmount={mlToInject} />
              </View>

              <AnimatedCard delay={0}>
                <View style={[styles.resultCard, { borderColor: t.colors.accent }]} data-testid="draw-amount-result">
                  <Text style={styles.resultLabel}>Draw Amount</Text>
                  <Text style={[styles.resultValue, { color: t.colors.accent }]}>
                    {mlToInject.toFixed(2)} mL
                  </Text>
                  <Text style={styles.resultSubtext}>
                    {unitsEquivalent.toFixed(1)} units ({(mlToInject * 1000).toFixed(1)} µL)
                  </Text>
                </View>
              </AnimatedCard>

              <View style={styles.infoCard}>
                <Ionicons name="information-circle" size={20} color={theme.colors.accent} />
                <Text style={styles.infoText}>
                  {isOilBased
                    ? `${selectedPeptide?.name || 'Compound'} at ${activeConcentration} mg/mL\nDose: ${doseValue} mg = ${mlToInject.toFixed(2)} mL to draw`
                    : hasReconstitution
                      ? `${effectiveVialSize}mg peptide + ${effectiveBacVolume}mL BAC water\nConcentration: ${activeConcentration.toFixed(1)} mcg/mL\nDose: ${doseValue} mcg = ${mlToInject.toFixed(2)} mL to draw`
                      : `Concentration: ${activeConcentration.toFixed(1)} mcg/mL\nDose: ${doseValue} mcg = ${mlToInject.toFixed(2)} mL to draw`
                  }
                </Text>
              </View>
            </>
          )}

          <View style={{ height: 120 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Peptide Selector Modal with Sections */}
      <Modal visible={showPeptideModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Compound</Text>
              <TouchableOpacity onPress={() => { setShowPeptideModal(false); setPeptideSearch(''); }}>
                <Ionicons name="close" size={24} color={theme.colors.text} />
              </TouchableOpacity>
            </View>
            <View style={styles.modalSearchContainer}>
              <Ionicons name="search" size={18} color={theme.colors.textMuted} />
              <TextInput
                style={styles.modalSearchInput}
                placeholder="Search peptides or compounds..."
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
            <SectionList
              sections={modalSections}
              keyExtractor={(item) => item.id}
              style={styles.modalList}
              keyboardShouldPersistTaps="handled"
              stickySectionHeadersEnabled
              renderSectionHeader={({ section: { title } }) => (
                <View style={[styles.modalSectionHeader, title === 'Oil-Based Injectables' && { borderTopWidth: 2, borderTopColor: theme.colors.warning + '40' }]}>
                  <Ionicons
                    name={title === 'Oil-Based Injectables' ? 'fitness-outline' : 'flask-outline'}
                    size={16}
                    color={title === 'Oil-Based Injectables' ? theme.colors.warning : theme.colors.accent}
                  />
                  <Text style={[styles.modalSectionHeaderText, title === 'Oil-Based Injectables' && { color: theme.colors.warning }]}>
                    {title}
                  </Text>
                </View>
              )}
              renderItem={({ item }) => {
                const isUserPeptide = userSelected.includes(item.id);
                const isInterested = userInterested.includes(item.id);
                const isActive = selectedPeptide?.id === item.id;
                const isOil = item.category === 'Oil-Based Injectable';
                return (
                  <TouchableOpacity
                    style={[styles.modalPeptideItem, isActive && styles.modalPeptideItemActive]}
                    onPress={() => handleSelectPeptide(item)}
                  >
                    <View style={styles.modalPeptideLeft}>
                      <Text style={[styles.modalPeptideName, isActive && styles.modalPeptideNameActive]}>{item.name}</Text>
                      <View style={styles.modalPeptideMeta}>
                        {!isOil && <Text style={styles.modalPeptideCategory}>{item.category}</Text>}
                        {isOil && item.typical_concentration && (
                          <Text style={[styles.modalPeptideCategory, { color: theme.colors.warning }]}>{item.typical_concentration}mg/mL</Text>
                        )}
                        {isUserPeptide && (
                          <View style={styles.myPeptideBadge}><Text style={styles.myPeptideBadgeText}>Using</Text></View>
                        )}
                        {isInterested && !isUserPeptide && (
                          <View style={[styles.myPeptideBadge, styles.interestedBadge]}><Text style={styles.myPeptideBadgeText}>Interested</Text></View>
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
                  onPress={() => { setShowPeptideModal(false); router.push('/peptide-request'); }}
                >
                  <Ionicons name="add-circle-outline" size={16} color={theme.colors.accent} />
                  <Text style={styles.requestPeptideText}>Request a new compound</Text>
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
  container: { flex: 1, backgroundColor: theme.colors.background },
  flex: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { padding: theme.spacing.md },

  peptideSelector: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: theme.colors.card, borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md, marginBottom: theme.spacing.sm, borderWidth: 1,
  },
  peptideSelectorLeft: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
  peptideSelectorLabel: { color: theme.colors.textMuted, fontSize: theme.fontSize.xs },
  peptideSelectorValue: { color: theme.colors.text, fontSize: theme.fontSize.lg, fontWeight: '600' },
  peptideInfoBar: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, marginBottom: theme.spacing.md, paddingHorizontal: theme.spacing.xs },
  peptideInfoChip: { backgroundColor: theme.colors.accent + '20', paddingHorizontal: theme.spacing.sm, paddingVertical: 2, borderRadius: theme.borderRadius.sm },
  peptideInfoChipText: { color: theme.colors.accent, fontSize: theme.fontSize.xs, fontWeight: '600' },
  peptideInfoDose: { color: theme.colors.textSecondary, fontSize: theme.fontSize.sm },
  peptideInfoFreq: { color: theme.colors.textMuted, fontSize: theme.fontSize.sm },

  sectionHeader: {
    flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm,
    marginBottom: theme.spacing.md, paddingBottom: theme.spacing.sm,
    borderBottomWidth: 1, borderBottomColor: theme.colors.border,
  },
  sectionHeaderText: { fontSize: theme.fontSize.lg, fontWeight: '700', letterSpacing: 0.5 },

  section: { marginBottom: theme.spacing.lg },
  sectionTitle: { color: theme.colors.text, fontSize: theme.fontSize.md, fontWeight: '600', marginBottom: theme.spacing.sm },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  optionButton: {
    paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.card, borderRadius: theme.borderRadius.md,
    borderWidth: 1, borderColor: theme.colors.border, minWidth: 50, alignItems: 'center',
  },
  optionButtonActive: { backgroundColor: theme.colors.accent, borderColor: theme.colors.accent },
  optionText: { color: theme.colors.text, fontSize: theme.fontSize.md },
  optionTextActive: { color: theme.colors.background, fontWeight: '600' },
  customButton: { flexDirection: 'row', alignItems: 'center', gap: 4, borderColor: theme.colors.accent },
  customInputContainer: {
    flexDirection: 'row', alignItems: 'center', marginTop: theme.spacing.sm,
    backgroundColor: theme.colors.card, borderRadius: theme.borderRadius.md,
    borderWidth: 1, borderColor: theme.colors.accent, overflow: 'hidden',
  },
  customInput: { flex: 1, padding: theme.spacing.md, color: theme.colors.text, fontSize: theme.fontSize.lg },
  customInputUnit: { paddingHorizontal: theme.spacing.md, color: theme.colors.accent, fontSize: theme.fontSize.lg, fontWeight: '600' },
  input: {
    backgroundColor: theme.colors.card, borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md, color: theme.colors.text, fontSize: theme.fontSize.lg,
    borderWidth: 1, borderColor: theme.colors.border,
  },
  inputHint: { color: theme.colors.textSecondary, fontSize: theme.fontSize.sm, marginTop: theme.spacing.xs },

  // Quick dose presets
  quickDoseRow: {
    flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm,
    marginTop: theme.spacing.sm, flexWrap: 'wrap',
  },
  quickDoseLabel: { color: theme.colors.textMuted, fontSize: theme.fontSize.sm },
  quickDoseButton: {
    paddingHorizontal: theme.spacing.md, paddingVertical: 6,
    backgroundColor: theme.colors.card, borderRadius: 20,
    borderWidth: 1, borderColor: theme.colors.accent + '40',
  },
  quickDoseButtonActive: {
    backgroundColor: theme.colors.accent + '20', borderColor: theme.colors.accent,
  },
  quickDoseText: { color: theme.colors.accent, fontSize: theme.fontSize.sm, fontWeight: '500' },
  quickDoseTextActive: { fontWeight: '700' },

  concentrationBar: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: theme.colors.card, borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md, marginBottom: theme.spacing.lg,
    borderWidth: 1,
  },
  concentrationBarLeft: {},
  concentrationBarLabel: { color: theme.colors.textMuted, fontSize: theme.fontSize.xs, marginBottom: 2 },
  concentrationBarValue: { fontSize: theme.fontSize.xl, fontWeight: 'bold' },
  concentrationBarRight: {},
  concentrationBarSub: { color: theme.colors.textSecondary, fontSize: theme.fontSize.xs },

  resultCard: {
    backgroundColor: theme.colors.card, borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg, alignItems: 'center', marginTop: theme.spacing.md, borderWidth: 1,
  },
  resultLabel: { color: theme.colors.textSecondary, fontSize: theme.fontSize.md, marginBottom: theme.spacing.xs },
  resultValue: { fontSize: theme.fontSize.xxxl, fontWeight: 'bold' },
  resultSubtext: { color: theme.colors.textSecondary, fontSize: theme.fontSize.sm, marginTop: theme.spacing.xs },

  infoCard: {
    flexDirection: 'row', backgroundColor: theme.colors.card, borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md, marginTop: theme.spacing.md, gap: theme.spacing.sm,
  },
  infoText: { flex: 1, color: theme.colors.textSecondary, fontSize: theme.fontSize.sm, lineHeight: 20 },

  syringeContainer: {
    backgroundColor: theme.colors.card, borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md, marginTop: theme.spacing.md,
  },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: theme.colors.card, borderTopLeftRadius: theme.borderRadius.xl, borderTopRightRadius: theme.borderRadius.xl, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: theme.spacing.lg, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  modalTitle: { color: theme.colors.text, fontSize: theme.fontSize.xl, fontWeight: '600' },
  modalSearchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.background, margin: theme.spacing.md, borderRadius: theme.borderRadius.md, paddingHorizontal: theme.spacing.md, gap: theme.spacing.sm },
  modalSearchInput: { flex: 1, padding: theme.spacing.sm + 2, color: theme.colors.text, fontSize: theme.fontSize.md },
  modalList: { maxHeight: '60%' as any },

  // Section headers in modal
  modalSectionHeader: {
    flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md, paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.background,
  },
  modalSectionHeaderText: {
    color: theme.colors.accent, fontSize: theme.fontSize.sm, fontWeight: '700',
    textTransform: 'uppercase', letterSpacing: 1,
  },

  modalPeptideItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: theme.spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  modalPeptideItemActive: { backgroundColor: theme.colors.accent + '10' },
  modalPeptideLeft: { flex: 1 },
  modalPeptideName: { color: theme.colors.text, fontSize: theme.fontSize.md, fontWeight: '600' },
  modalPeptideNameActive: { color: theme.colors.accent },
  modalPeptideMeta: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, marginTop: 2 },
  modalPeptideCategory: { color: theme.colors.textMuted, fontSize: theme.fontSize.sm },
  modalPeptideDose: { color: theme.colors.textSecondary, fontSize: theme.fontSize.sm },
  myPeptideBadge: { backgroundColor: theme.colors.accent + '20', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4 },
  interestedBadge: { backgroundColor: theme.colors.warning + '20' },
  myPeptideBadgeText: { color: theme.colors.accent, fontSize: 10, fontWeight: '600' },
  requestPeptideLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: theme.spacing.md, gap: theme.spacing.xs, backgroundColor: theme.colors.cardElevated },
  requestPeptideText: { color: theme.colors.accent, fontSize: theme.fontSize.sm },
});
