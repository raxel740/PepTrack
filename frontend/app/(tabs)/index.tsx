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

const VIAL_SIZES = [1, 2, 5, 10, 15, 20, 30, 50, 100];
const BAC_VOLUMES = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 10];
const SYRINGE_SIZES = [0.5, 1] as const;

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

  const [vialSize, setVialSize] = useState<number | null>(5);
  const [customVialSize, setCustomVialSize] = useState('');
  const [showCustomVial, setShowCustomVial] = useState(false);
  const [bacVolume, setBacVolume] = useState<number | null>(2);
  const [customBacVolume, setCustomBacVolume] = useState('');
  const [showCustomBac, setShowCustomBac] = useState(false);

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

  const isOilBased = selectedPeptide?.category === 'Oil-Based Injectable';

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

  const modalSections = useMemo(() => {
    const regular = filteredPeptides.filter(p => p.category !== 'Oil-Based Injectable');
    const oilBased = filteredPeptides.filter(p => p.category === 'Oil-Based Injectable');
    const sections: { title: string; data: Peptide[] }[] = [];
    if (regular.length > 0) sections.push({ title: 'Peptides', data: regular });
    if (oilBased.length > 0) sections.push({ title: 'Oil-Based Injectables', data: oilBased });
    return sections;
  }, [filteredPeptides]);

  const quickDoses = useMemo(() => {
    if (!selectedPeptide) return [];
    return parseQuickDoses(selectedPeptide.common_dose_range);
  }, [selectedPeptide]);

  const effectiveVialSize = showCustomVial ? (parseFloat(customVialSize) || 0) : (vialSize || 0);
  const effectiveBacVolume = showCustomBac ? (parseFloat(customBacVolume) || 0) : (bacVolume || 0);
  const concentrationPerML = effectiveBacVolume > 0 ? (effectiveVialSize * 1000) / effectiveBacVolume : 0;

  let activeConcentration: number;
  if (isOilBased) {
    activeConcentration = customConcentration ? parseFloat(customConcentration) : (selectedPeptide?.typical_concentration || 0);
  } else {
    activeConcentration = customConcentration ? parseFloat(customConcentration) : concentrationPerML;
  }

  const doseValue = parseFloat(desiredDose) || 0;
  const mlToInject = activeConcentration > 0 ? doseValue / activeConcentration : 0;
  const unitsEquivalent = mlToInject * 100;

  const handleVialSelect = (size: number) => { setVialSize(size); setShowCustomVial(false); setCustomVialSize(''); };
  const handleBacSelect = (vol: number) => { setBacVolume(vol); setShowCustomBac(false); setCustomBacVolume(''); };
  const handleSelectPeptide = (peptide: Peptide) => {
    setSelectedPeptide(peptide); setShowPeptideModal(false); setPeptideSearch(''); setDesiredDose(''); setCustomConcentration('');
  };

  const scrollToInput = (key: string) => {
    const y = inputPositions.current[key];
    if (y !== undefined && scrollRef.current) scrollRef.current.scrollTo({ y: Math.max(0, y - 120), animated: true });
  };

  const userSelected = user?.selected_peptides || [];
  const userInterested = user?.interested_peptides || [];
  const hasReconstitution = effectiveVialSize > 0 && effectiveBacVolume > 0;

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }} keyboardVerticalOffset={90}>
        <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" showsVerticalScrollIndicator={false}>

          {/* Compound Selector — sharp glass */}
          <TouchableOpacity style={s.selector} onPress={() => setShowPeptideModal(true)} data-testid="peptide-selector">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={s.selectorIcon}>
                <Ionicons name={isOilBased ? 'fitness' : 'flask'} size={16} color={t.colors.accent} />
              </View>
              <View>
                <Text style={s.selectorLabel}>{isOilBased ? 'COMPOUND' : 'PEPTIDE'}</Text>
                <Text style={s.selectorValue}>{selectedPeptide ? selectedPeptide.name : 'Select a compound...'}</Text>
              </View>
            </View>
            <Ionicons name="chevron-down" size={18} color="#555" />
          </TouchableOpacity>

          {selectedPeptide && (
            <View style={s.metaRow}>
              <View style={[s.metaChip, isOilBased && { borderColor: t.colors.warning + '40' }]}>
                <Text style={[s.metaChipText, isOilBased && { color: t.colors.warning }]}>{selectedPeptide.category}</Text>
              </View>
              <Text style={s.metaText}>{selectedPeptide.common_dose_range}</Text>
              <Text style={s.metaDim}>{selectedPeptide.frequency}</Text>
            </View>
          )}

          {/* RECONSTITUTION — peptides only */}
          {!isOilBased && (
            <>
              <View style={s.sectionBar}>
                <View style={[s.sectionAccent, { backgroundColor: t.colors.accent }]} />
                <Text style={s.sectionTitle}>RECONSTITUTION</Text>
              </View>

              <View style={s.field}>
                <Text style={s.fieldLabel}>Vial Size (mg)</Text>
                <View style={s.chipRow}>
                  {VIAL_SIZES.map(size => (
                    <TouchableOpacity key={size} style={[s.chip, vialSize === size && !showCustomVial && s.chipActive]} onPress={() => handleVialSelect(size)} data-testid={`vial-size-${size}`}>
                      <Text style={[s.chipText, vialSize === size && !showCustomVial && s.chipTextActive]}>{size}</Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity style={[s.chip, s.chipOutline, showCustomVial && s.chipActive]} onPress={() => { setShowCustomVial(true); setVialSize(null); }}>
                    <Text style={[s.chipText, showCustomVial && s.chipTextActive]}>Other</Text>
                  </TouchableOpacity>
                </View>
                {showCustomVial && (
                  <View style={s.inlineInput} onLayout={e => { inputPositions.current['customVial'] = e.nativeEvent.layout.y; }}>
                    <TextInput style={s.inlineInputField} placeholder="mg" placeholderTextColor="#444" keyboardType="decimal-pad" value={customVialSize} onChangeText={setCustomVialSize} onFocus={() => scrollToInput('customVial')} />
                  </View>
                )}
              </View>

              <View style={s.field}>
                <Text style={s.fieldLabel}>BAC Water (mL)</Text>
                <View style={s.chipRow}>
                  {BAC_VOLUMES.map(vol => (
                    <TouchableOpacity key={vol} style={[s.chip, bacVolume === vol && !showCustomBac && s.chipActive]} onPress={() => handleBacSelect(vol)} data-testid={`bac-volume-${vol}`}>
                      <Text style={[s.chipText, bacVolume === vol && !showCustomBac && s.chipTextActive]}>{vol}</Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity style={[s.chip, s.chipOutline, showCustomBac && s.chipActive]} onPress={() => { setShowCustomBac(true); setBacVolume(null); }}>
                    <Text style={[s.chipText, showCustomBac && s.chipTextActive]}>Other</Text>
                  </TouchableOpacity>
                </View>
                {showCustomBac && (
                  <View style={s.inlineInput} onLayout={e => { inputPositions.current['customBac'] = e.nativeEvent.layout.y; }}>
                    <TextInput style={s.inlineInputField} placeholder="mL" placeholderTextColor="#444" keyboardType="decimal-pad" value={customBacVolume} onChangeText={setCustomBacVolume} onFocus={() => scrollToInput('customBac')} />
                  </View>
                )}
              </View>

              {hasReconstitution && (
                <View style={s.concBar}>
                  <View>
                    <Text style={s.concLabel}>CONCENTRATION</Text>
                    <Text style={[s.concValue, { color: t.colors.accent }]}>{concentrationPerML.toFixed(1)} <Text style={s.concUnit}>mcg/mL</Text></Text>
                  </View>
                  <Text style={s.concSub}>0.01 mL = {(concentrationPerML / 100).toFixed(2)} mcg</Text>
                </View>
              )}
            </>
          )}

          {/* DOSAGE */}
          <View style={s.sectionBar}>
            <View style={[s.sectionAccent, { backgroundColor: t.colors.accent }]} />
            <Text style={s.sectionTitle}>DOSAGE</Text>
          </View>

          <View style={s.field} onLayout={e => { inputPositions.current['concentration'] = e.nativeEvent.layout.y; }}>
            <Text style={s.fieldLabel}>{isOilBased ? 'Vial Concentration (mg/mL)' : hasReconstitution ? 'Override (mcg/mL)' : 'Concentration (mcg/mL)'}</Text>
            <TextInput
              style={s.input}
              placeholder={isOilBased ? `${selectedPeptide?.typical_concentration || 250} mg/mL` : hasReconstitution ? `${concentrationPerML.toFixed(1)}` : 'Enter concentration'}
              placeholderTextColor="#444"
              keyboardType="decimal-pad"
              value={customConcentration}
              onChangeText={setCustomConcentration}
              onFocus={() => scrollToInput('concentration')}
              data-testid="concentration-input"
            />
          </View>

          <View style={s.field} onLayout={e => { inputPositions.current['dose'] = e.nativeEvent.layout.y; }}>
            <Text style={s.fieldLabel}>Desired Dose ({isOilBased ? 'mg' : 'mcg'})</Text>
            <TextInput
              style={s.input}
              placeholder={`Enter dose in ${isOilBased ? 'mg' : 'mcg'}`}
              placeholderTextColor="#444"
              keyboardType="decimal-pad"
              value={desiredDose}
              onChangeText={setDesiredDose}
              onFocus={() => scrollToInput('dose')}
              data-testid="desired-dose-input"
            />
            {quickDoses.length > 0 && (
              <View style={s.quickRow}>
                {quickDoses.map(dose => (
                  <TouchableOpacity key={dose} style={[s.quickChip, parseFloat(desiredDose) === dose && s.quickChipActive]} onPress={() => setDesiredDose(String(dose))} data-testid={`quick-dose-${dose}`}>
                    <Text style={[s.quickChipText, parseFloat(desiredDose) === dose && s.quickChipTextActive]}>{dose}{isOilBased ? 'mg' : 'mcg'}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          <View style={s.field}>
            <Text style={s.fieldLabel}>Syringe</Text>
            <View style={s.chipRow}>
              {SYRINGE_SIZES.map(size => (
                <TouchableOpacity key={size} style={[s.chip, syringeSize === size && s.chipActive]} onPress={() => setSyringeSize(size)} data-testid={`syringe-size-${size}`}>
                  <Text style={[s.chipText, syringeSize === size && s.chipTextActive]}>{size}mL</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* RESULT */}
          {doseValue > 0 && activeConcentration > 0 && (
            <>
              <View style={s.syringeBox} data-testid="syringe-visual-container">
                <SyringeVisual syringeSize={syringeSize} drawAmount={mlToInject} />
              </View>

              <View style={[s.resultCard, { borderColor: t.colors.accent + '30' }]} data-testid="draw-amount-result">
                <Text style={s.resultLabel}>DRAW</Text>
                <Text style={[s.resultBig, { color: t.colors.accent }]}>{mlToInject.toFixed(2)}<Text style={s.resultUnit}> mL</Text></Text>
                <Text style={s.resultSub}>{unitsEquivalent.toFixed(1)} units  /  {(mlToInject * 1000).toFixed(1)} µL</Text>
              </View>

              <View style={s.infoBox}>
                <Text style={s.infoText}>
                  {isOilBased
                    ? `${selectedPeptide?.name} @ ${activeConcentration} mg/mL — ${doseValue} mg = ${mlToInject.toFixed(2)} mL`
                    : hasReconstitution
                      ? `${effectiveVialSize}mg + ${effectiveBacVolume}mL BAC — ${activeConcentration.toFixed(1)} mcg/mL — ${doseValue} mcg = ${mlToInject.toFixed(2)} mL`
                      : `${activeConcentration.toFixed(1)} mcg/mL — ${doseValue} mcg = ${mlToInject.toFixed(2)} mL`
                  }
                </Text>
              </View>
            </>
          )}

          <View style={{ height: 120 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Compound Picker Modal */}
      <Modal visible={showPeptideModal} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={s.modalSheet}>
            <View style={s.modalHead}>
              <Text style={s.modalTitle}>Select Compound</Text>
              <TouchableOpacity onPress={() => { setShowPeptideModal(false); setPeptideSearch(''); }} hitSlop={16}>
                <Ionicons name="close" size={22} color="#777" />
              </TouchableOpacity>
            </View>
            <View style={s.modalSearch}>
              <Ionicons name="search" size={16} color="#555" />
              <TextInput style={s.modalSearchInput} placeholder="Search..." placeholderTextColor="#444" value={peptideSearch} onChangeText={setPeptideSearch} autoFocus />
              {peptideSearch.length > 0 && (
                <TouchableOpacity onPress={() => setPeptideSearch('')} hitSlop={12}>
                  <Ionicons name="close-circle" size={16} color="#555" />
                </TouchableOpacity>
              )}
            </View>
            <SectionList
              sections={modalSections}
              keyExtractor={item => item.id}
              style={{ flex: 1 }}
              keyboardShouldPersistTaps="handled"
              stickySectionHeadersEnabled
              renderSectionHeader={({ section: { title } }) => (
                <View style={[s.modalSectionHead, title === 'Oil-Based Injectables' && { borderTopWidth: 1, borderTopColor: theme.colors.warning + '20' }]}>
                  <Ionicons name={title === 'Oil-Based Injectables' ? 'fitness-outline' : 'flask-outline'} size={12} color={title === 'Oil-Based Injectables' ? theme.colors.warning : theme.colors.accent} />
                  <Text style={[s.modalSectionHeadText, title === 'Oil-Based Injectables' && { color: theme.colors.warning }]}>{title}</Text>
                </View>
              )}
              renderItem={({ item }) => {
                const isActive = selectedPeptide?.id === item.id;
                const isOil = item.category === 'Oil-Based Injectable';
                return (
                  <TouchableOpacity style={[s.modalItem, isActive && { backgroundColor: 'rgba(0,212,255,0.05)' }]} onPress={() => handleSelectPeptide(item)}>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.modalItemName, isActive && { color: t.colors.accent }]}>{item.name}</Text>
                      <Text style={s.modalItemMeta}>
                        {isOil && item.typical_concentration ? `${item.typical_concentration}mg/mL` : item.category}
                        {userSelected.includes(item.id) ? '  ·  Using' : userInterested.includes(item.id) ? '  ·  Interested' : ''}
                      </Text>
                    </View>
                    <Text style={s.modalItemDose}>{item.common_dose_range}</Text>
                  </TouchableOpacity>
                );
              }}
              ListFooterComponent={
                <TouchableOpacity style={s.modalFooterLink} onPress={() => { setShowPeptideModal(false); router.push('/peptide-request'); }}>
                  <Ionicons name="add" size={14} color={theme.colors.accent} />
                  <Text style={{ color: theme.colors.accent, fontSize: 13 }}>Request a compound</Text>
                </TouchableOpacity>
              }
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  content: { padding: 20, paddingTop: 12 },

  // Selector — glass + sharp
  selector: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder,
    padding: 16, marginBottom: 8, borderRadius: 0,
  },
  selectorIcon: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,212,255,0.08)', borderRadius: 0 },
  selectorLabel: { color: '#555', fontSize: 10, fontWeight: '700', letterSpacing: 1.5 },
  selectorValue: { color: '#fff', fontSize: 15, fontWeight: '500', marginTop: 1 },

  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 20, paddingHorizontal: 2 },
  metaChip: { borderWidth: 1, borderColor: 'rgba(0,212,255,0.2)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 0 },
  metaChipText: { color: theme.colors.accent, fontSize: 10, fontWeight: '600', letterSpacing: 0.5 },
  metaText: { color: '#888', fontSize: 12 },
  metaDim: { color: '#555', fontSize: 12 },

  // Section bars — minimal line accent
  sectionBar: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16, marginTop: 8 },
  sectionAccent: { width: 3, height: 14, borderRadius: 0 },
  sectionTitle: { color: '#666', fontSize: 11, fontWeight: '700', letterSpacing: 2 },

  // Fields
  field: { marginBottom: 20 },
  fieldLabel: { color: '#888', fontSize: 12, fontWeight: '600', marginBottom: 8, letterSpacing: 0.3 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 8, backgroundColor: theme.colors.glass,
    borderWidth: 1, borderColor: theme.colors.glassBorder, borderRadius: 0, minWidth: 40, alignItems: 'center',
  },
  chipActive: { backgroundColor: theme.colors.accent, borderColor: theme.colors.accent },
  chipOutline: { borderColor: 'rgba(0,212,255,0.2)' },
  chipText: { color: '#aaa', fontSize: 13, fontWeight: '500' },
  chipTextActive: { color: '#000', fontWeight: '700' },

  inlineInput: { marginTop: 8, backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.accent + '40', borderRadius: 0 },
  inlineInputField: { padding: 12, color: '#fff', fontSize: 15 },

  input: {
    backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder,
    padding: 14, color: '#fff', fontSize: 15, borderRadius: 0,
  },

  // Concentration bar — glass
  concBar: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end',
    backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder,
    padding: 16, marginBottom: 24, borderRadius: 0,
  },
  concLabel: { color: '#555', fontSize: 10, fontWeight: '700', letterSpacing: 1.5, marginBottom: 4 },
  concValue: { fontSize: 22, fontWeight: '700' },
  concUnit: { fontSize: 13, fontWeight: '500' },
  concSub: { color: '#555', fontSize: 11 },

  // Quick dose
  quickRow: { flexDirection: 'row', gap: 6, marginTop: 10 },
  quickChip: { paddingHorizontal: 14, paddingVertical: 6, backgroundColor: 'transparent', borderWidth: 1, borderColor: 'rgba(0,212,255,0.2)', borderRadius: 0 },
  quickChipActive: { backgroundColor: 'rgba(0,212,255,0.1)', borderColor: theme.colors.accent },
  quickChipText: { color: theme.colors.accent, fontSize: 12, fontWeight: '500' },
  quickChipTextActive: { fontWeight: '700' },

  // Syringe + Result
  syringeBox: { backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder, padding: 12, marginTop: 8, borderRadius: 0 },
  resultCard: {
    backgroundColor: theme.colors.glass, borderWidth: 1,
    padding: 24, alignItems: 'center', marginTop: 12, borderRadius: 0,
  },
  resultLabel: { color: '#555', fontSize: 10, fontWeight: '700', letterSpacing: 2, marginBottom: 6 },
  resultBig: { fontSize: 36, fontWeight: '700', letterSpacing: -1 },
  resultUnit: { fontSize: 16, fontWeight: '500' },
  resultSub: { color: '#555', fontSize: 12, marginTop: 6, letterSpacing: 0.5 },

  infoBox: { backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder, padding: 14, marginTop: 8, borderRadius: 0 },
  infoText: { color: '#666', fontSize: 12, lineHeight: 18 },

  // Modal — glass sheet
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#111', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)', maxHeight: '82%', flex: 1 },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' },
  modalTitle: { color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 0.5 },
  modalSearch: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.03)', margin: 12, paddingHorizontal: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)', borderRadius: 0 },
  modalSearchInput: { flex: 1, padding: 10, color: '#fff', fontSize: 14 },
  modalSectionHead: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#0A0A0A' },
  modalSectionHeadText: { color: theme.colors.accent, fontSize: 10, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase' },
  modalItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.03)' },
  modalItemName: { color: '#ddd', fontSize: 14, fontWeight: '500' },
  modalItemMeta: { color: '#555', fontSize: 11, marginTop: 2 },
  modalItemDose: { color: '#666', fontSize: 12 },
  modalFooterLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 16, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.04)' },
});
