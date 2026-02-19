import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Modal,
  FlatList,
  SectionList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme, useTheme } from '../../src/utils/theme';
import { protocolsAPI, dosesAPI, peptidesAPI, cyclesAPI } from '../../src/services/api';
import { Peptide } from '../../src/types';
import { AnimatedCard } from '../../src/utils/animations';

type SubTab = 'protocols' | 'cycles';

// ============ FREQUENCY HELPERS ============
const FREQ_OPTIONS = [
  { value: 'daily', label: 'Daily' },
  { value: 'eod', label: 'EOD' },
  { value: 'e3d', label: 'E3D' },
  { value: '2x_weekly', label: '2x/wk' },
  { value: 'weekly', label: 'Weekly' },
];

function getInjectionDaysForWeek(freq: string, weekNum: number, startWeek: number, endWeek: number): number[] {
  if (weekNum < startWeek || weekNum > endWeek) return [];
  switch (freq) {
    case 'daily': return [0, 1, 2, 3, 4, 5, 6];
    case 'eod': return [0, 2, 4, 6];
    case 'e3d': return [0, 3, 6];
    case '2x_weekly': return [0, 3];
    case 'weekly': return [0];
    default: return [0];
  }
}

function getWeekLabel(weekNum: number, startDate: string): string {
  const start = new Date(startDate);
  start.setDate(start.getDate() + (weekNum - 1) * 7);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const fmt = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;
  return `${fmt(start)} - ${fmt(end)}`;
}

// ============ MAIN COMPONENT ============
export default function ProtocolScreen() {
  const router = useRouter();
  const t = useTheme();
  const [subTab, setSubTab] = useState<SubTab>('protocols');

  // Protocol state
  const [protocols, setProtocols] = useState<any[]>([]);
  const [loadingProtocols, setLoadingProtocols] = useState(true);

  // Cycle state
  const [cycles, setCycles] = useState<any[]>([]);
  const [loadingCycles, setLoadingCycles] = useState(true);
  const [showCycleCreator, setShowCycleCreator] = useState(false);
  const [viewingCycle, setViewingCycle] = useState<any>(null);

  useFocusEffect(
    useCallback(() => {
      loadProtocols();
      loadCycles();
    }, [])
  );

  const loadProtocols = async () => {
    try {
      const data = await protocolsAPI.getAll();
      setProtocols(data);
    } catch (e) { console.error(e); }
    finally { setLoadingProtocols(false); }
  };

  const loadCycles = async () => {
    try {
      const data = await cyclesAPI.getAll();
      setCycles(data);
    } catch (e) { console.error(e); }
    finally { setLoadingCycles(false); }
  };

  const deleteCycle = async (id: string) => {
    try {
      await cyclesAPI.delete(id);
      setCycles(prev => prev.filter(c => c.id !== id));
    } catch (e) { Alert.alert('Error', 'Failed to delete cycle'); }
  };

  const logDose = async (protocolId: string, peptide: any) => {
    try {
      await dosesAPI.log({
        protocol_id: protocolId,
        peptide_id: peptide.peptide_id,
        peptide_name: peptide.peptide_name,
        amount: peptide.dose_mcg,
        unit: 'mcg',
      });
      Alert.alert('Logged', `${peptide.peptide_name} dose logged!`);
    } catch (e) { Alert.alert('Error', 'Failed to log dose'); }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Sub-tab navigation */}
      <View style={styles.subTabBar}>
        <TouchableOpacity
          style={[styles.subTabButton, subTab === 'protocols' && styles.subTabActive]}
          onPress={() => setSubTab('protocols')}
          data-testid="sub-tab-protocols"
        >
          <Ionicons name="list-outline" size={16} color={subTab === 'protocols' ? theme.colors.background : theme.colors.textSecondary} />
          <Text style={[styles.subTabText, subTab === 'protocols' && styles.subTabTextActive]}>Protocols</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.subTabButton, subTab === 'cycles' && styles.subTabActive]}
          onPress={() => setSubTab('cycles')}
          data-testid="sub-tab-cycles"
        >
          <Ionicons name="calendar-outline" size={16} color={subTab === 'cycles' ? theme.colors.background : theme.colors.textSecondary} />
          <Text style={[styles.subTabText, subTab === 'cycles' && styles.subTabTextActive]}>Cycle Builder</Text>
        </TouchableOpacity>
      </View>

      {subTab === 'protocols' ? (
        <ProtocolsList
          protocols={protocols}
          loading={loadingProtocols}
          onLogDose={logDose}
          onRefresh={loadProtocols}
          router={router}
        />
      ) : (
        <CyclesList
          cycles={cycles}
          loading={loadingCycles}
          onDelete={deleteCycle}
          onRefresh={loadCycles}
          onView={setViewingCycle}
          onCreateNew={() => setShowCycleCreator(true)}
        />
      )}

      {/* Cycle Creator Modal */}
      {showCycleCreator && (
        <CycleCreatorModal
          visible={showCycleCreator}
          onClose={() => setShowCycleCreator(false)}
          onCreated={() => { setShowCycleCreator(false); loadCycles(); }}
        />
      )}

      {/* Cycle Detail/Calendar Modal */}
      {viewingCycle && (
        <CycleDetailModal
          cycle={viewingCycle}
          onClose={() => setViewingCycle(null)}
        />
      )}
    </SafeAreaView>
  );
}

// ============ PROTOCOLS LIST ============
function ProtocolsList({ protocols, loading, onLogDose, onRefresh, router }: any) {
  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={theme.colors.accent} /></View>;
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
      {protocols.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="flask-outline" size={48} color={theme.colors.textMuted} />
          <Text style={styles.emptyTitle}>No Protocols Yet</Text>
          <Text style={styles.emptySubtext}>Create a protocol to start tracking your doses</Text>
          <TouchableOpacity style={styles.createButton} onPress={() => router.push('/protocol/create')} data-testid="create-protocol-btn">
            <Ionicons name="add" size={20} color={theme.colors.background} />
            <Text style={styles.createButtonText}>Create Protocol</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <TouchableOpacity style={styles.createButton} onPress={() => router.push('/protocol/create')} data-testid="create-protocol-btn">
            <Ionicons name="add" size={20} color={theme.colors.background} />
            <Text style={styles.createButtonText}>New Protocol</Text>
          </TouchableOpacity>
          {protocols.map((proto: any, i: number) => (
            <AnimatedCard key={proto.id} delay={i * 60}>
              <View style={styles.protocolCard}>
                <Text style={styles.protocolName}>{proto.name}</Text>
                <Text style={styles.protocolSub}>{proto.peptides?.length || 0} compounds</Text>
                {proto.peptides?.map((pep: any, j: number) => (
                  <View key={j} style={styles.protocolPeptide}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.protocolPeptideName}>{pep.peptide_name}</Text>
                      <Text style={styles.protocolPeptideDose}>{pep.dose_mcg} mcg - {pep.schedule_type}</Text>
                    </View>
                    <TouchableOpacity
                      style={styles.logButton}
                      onPress={() => onLogDose(proto.id, pep)}
                      data-testid={`log-dose-${j}`}
                    >
                      <Ionicons name="checkmark-circle" size={22} color={theme.colors.success} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            </AnimatedCard>
          ))}
        </>
      )}
      <View style={{ height: 100 }} />
    </ScrollView>
  );
}

// ============ CYCLES LIST ============
function CyclesList({ cycles, loading, onDelete, onRefresh, onView, onCreateNew }: any) {
  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={theme.colors.accent} /></View>;
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
      <TouchableOpacity style={styles.createButton} onPress={onCreateNew} data-testid="create-cycle-btn">
        <Ionicons name="add" size={20} color={theme.colors.background} />
        <Text style={styles.createButtonText}>New Cycle</Text>
      </TouchableOpacity>

      {cycles.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="calendar-outline" size={48} color={theme.colors.textMuted} />
          <Text style={styles.emptyTitle}>No Cycles Yet</Text>
          <Text style={styles.emptySubtext}>Plan your multi-compound cycles with a calendar view</Text>
        </View>
      ) : (
        cycles.map((cycle: any, i: number) => (
          <AnimatedCard key={cycle.id} delay={i * 60}>
            <TouchableOpacity style={styles.cycleCard} onPress={() => onView(cycle)} data-testid={`cycle-card-${i}`}>
              <View style={styles.cycleCardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cycleName}>{cycle.name}</Text>
                  <Text style={styles.cycleSub}>{cycle.duration_weeks} weeks - {cycle.compounds?.length || 0} compounds</Text>
                </View>
                <View style={styles.cycleCardActions}>
                  {cycle.is_active && <View style={styles.activeBadge}><Text style={styles.activeBadgeText}>Active</Text></View>}
                  <TouchableOpacity onPress={() => {
                    Alert.alert('Delete Cycle', 'Are you sure?', [
                      { text: 'Cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => onDelete(cycle.id) },
                    ]);
                  }}>
                    <Ionicons name="trash-outline" size={18} color={theme.colors.error} />
                  </TouchableOpacity>
                </View>
              </View>
              <View style={styles.cycleCompounds}>
                {cycle.compounds?.map((comp: any, j: number) => (
                  <View key={j} style={styles.cycleCompoundChip}>
                    <Text style={styles.cycleCompoundChipText}>{comp.compound_name}</Text>
                    <Text style={styles.cycleCompoundChipDose}>{comp.dose_amount}{comp.dose_unit}</Text>
                  </View>
                ))}
              </View>
              <Text style={styles.cycleDate}>Start: {cycle.start_date}</Text>
            </TouchableOpacity>
          </AnimatedCard>
        ))
      )}
      <View style={{ height: 100 }} />
    </ScrollView>
  );
}

// ============ CYCLE CREATOR MODAL ============
function CycleCreatorModal({ visible, onClose, onCreated }: { visible: boolean; onClose: () => void; onCreated: () => void }) {
  const [name, setName] = useState('');
  const [durationWeeks, setDurationWeeks] = useState('12');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [compounds, setCompounds] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [peptides, setPeptides] = useState<Peptide[]>([]);
  const [showCompoundPicker, setShowCompoundPicker] = useState(false);
  const [compoundSearch, setCompoundSearch] = useState('');

  useEffect(() => { peptidesAPI.getAll().then(setPeptides).catch(() => {}); }, []);

  const modalSections = useMemo(() => {
    const filtered = compoundSearch
      ? peptides.filter(p => p.name.toLowerCase().includes(compoundSearch.toLowerCase()))
      : peptides;
    const regular = filtered.filter(p => p.category !== 'Oil-Based Injectable');
    const oilBased = filtered.filter(p => p.category === 'Oil-Based Injectable');
    const sections: { title: string; data: Peptide[] }[] = [];
    if (regular.length > 0) sections.push({ title: 'Peptides', data: regular });
    if (oilBased.length > 0) sections.push({ title: 'Oil-Based Injectables', data: oilBased });
    return sections;
  }, [peptides, compoundSearch]);

  const addCompound = (peptide: Peptide) => {
    if (compounds.find(c => c.compound_id === peptide.id)) return;
    const isOil = peptide.category === 'Oil-Based Injectable';
    setCompounds([...compounds, {
      compound_id: peptide.id,
      compound_name: peptide.name,
      dose_amount: 0,
      dose_unit: isOil ? 'mg' : 'mcg',
      frequency: isOil ? '2x_weekly' : 'daily',
      concentration: peptide.typical_concentration || 0,
      start_week: 1,
      end_week: parseInt(durationWeeks) || 12,
    }]);
    setShowCompoundPicker(false);
    setCompoundSearch('');
  };

  const updateCompound = (idx: number, field: string, value: any) => {
    setCompounds(prev => prev.map((c, i) => i === idx ? { ...c, [field]: value } : c));
  };

  const removeCompound = (idx: number) => {
    setCompounds(prev => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    if (!name.trim()) { Alert.alert('Error', 'Enter a cycle name'); return; }
    if (compounds.length === 0) { Alert.alert('Error', 'Add at least one compound'); return; }
    const invalid = compounds.find(c => !c.dose_amount || c.dose_amount <= 0);
    if (invalid) { Alert.alert('Error', `Enter a valid dose for ${invalid.compound_name}`); return; }

    setSaving(true);
    try {
      await cyclesAPI.create({
        name: name.trim(),
        compounds,
        duration_weeks: parseInt(durationWeeks) || 12,
        start_date: startDate,
        notes: notes.trim() || undefined,
      });
      onCreated();
    } catch (e) { Alert.alert('Error', 'Failed to create cycle'); }
    finally { setSaving(false); }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalFullContent}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
        >
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>New Cycle</Text>
            <TouchableOpacity onPress={onClose}><Ionicons name="close" size={24} color={theme.colors.text} /></TouchableOpacity>
          </View>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: theme.spacing.md, paddingBottom: 120 }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
          >
            <View style={styles.formField}>
              <Text style={styles.fieldLabel}>Cycle Name</Text>
              <TextInput style={styles.fieldInput} placeholder="e.g., 12 Week Blast" placeholderTextColor={theme.colors.textMuted} value={name} onChangeText={setName} />
            </View>

            <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
              <View style={[styles.formField, { flex: 1 }]}>
                <Text style={styles.fieldLabel}>Duration (weeks)</Text>
                <TextInput style={styles.fieldInput} keyboardType="number-pad" value={durationWeeks} onChangeText={setDurationWeeks} />
              </View>
              <View style={[styles.formField, { flex: 1 }]}>
                <Text style={styles.fieldLabel}>Start Date</Text>
                <TextInput style={styles.fieldInput} placeholder="YYYY-MM-DD" placeholderTextColor={theme.colors.textMuted} value={startDate} onChangeText={setStartDate} />
              </View>
            </View>

            {/* Compounds */}
            <View style={styles.sectionDivider}>
              <Ionicons name="fitness-outline" size={16} color={theme.colors.accent} />
              <Text style={styles.sectionDividerText}>Compounds</Text>
            </View>

            {compounds.map((comp, idx) => (
              <View key={idx} style={styles.compoundCard}>
                <View style={styles.compoundCardHeader}>
                  <Text style={styles.compoundCardName}>{comp.compound_name}</Text>
                  <TouchableOpacity onPress={() => removeCompound(idx)}>
                    <Ionicons name="close-circle" size={22} color={theme.colors.error} />
                  </TouchableOpacity>
                </View>
                <View style={{ flexDirection: 'row', gap: theme.spacing.sm, flexWrap: 'wrap' }}>
                  <View style={[styles.miniField, { flex: 1, minWidth: 80 }]}>
                    <Text style={styles.miniLabel}>Dose ({comp.dose_unit})</Text>
                    <TextInput
                      style={styles.miniInput}
                      keyboardType="decimal-pad"
                      value={comp.dose_amount ? String(comp.dose_amount) : ''}
                      onChangeText={(v) => updateCompound(idx, 'dose_amount', parseFloat(v) || 0)}
                    />
                  </View>
                  {comp.concentration > 0 && (
                    <View style={[styles.miniField, { flex: 1, minWidth: 80 }]}>
                      <Text style={styles.miniLabel}>Conc ({comp.dose_unit}/mL)</Text>
                      <TextInput
                        style={styles.miniInput}
                        keyboardType="decimal-pad"
                        value={comp.concentration ? String(comp.concentration) : ''}
                        onChangeText={(v) => updateCompound(idx, 'concentration', parseFloat(v) || 0)}
                      />
                    </View>
                  )}
                  <View style={[styles.miniField, { flex: 1, minWidth: 60 }]}>
                    <Text style={styles.miniLabel}>Wk {comp.start_week}-{comp.end_week}</Text>
                    <View style={{ flexDirection: 'row', gap: 4 }}>
                      <TextInput
                        style={[styles.miniInput, { flex: 1 }]}
                        keyboardType="number-pad"
                        value={String(comp.start_week)}
                        onChangeText={(v) => updateCompound(idx, 'start_week', parseInt(v) || 1)}
                      />
                      <TextInput
                        style={[styles.miniInput, { flex: 1 }]}
                        keyboardType="number-pad"
                        value={String(comp.end_week)}
                        onChangeText={(v) => updateCompound(idx, 'end_week', parseInt(v) || 12)}
                      />
                    </View>
                  </View>
                </View>
                <View style={styles.freqRow}>
                  {FREQ_OPTIONS.map((opt) => (
                    <TouchableOpacity
                      key={opt.value}
                      style={[styles.freqChip, comp.frequency === opt.value && styles.freqChipActive]}
                      onPress={() => updateCompound(idx, 'frequency', opt.value)}
                    >
                      <Text style={[styles.freqChipText, comp.frequency === opt.value && styles.freqChipTextActive]}>{opt.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ))}

            <TouchableOpacity style={styles.addCompoundButton} onPress={() => setShowCompoundPicker(true)} data-testid="add-compound-btn">
              <Ionicons name="add-circle-outline" size={20} color={theme.colors.accent} />
              <Text style={styles.addCompoundText}>Add Compound</Text>
            </TouchableOpacity>

            <View style={styles.formField}>
              <Text style={styles.fieldLabel}>Notes (optional)</Text>
              <TextInput
                style={[styles.fieldInput, { minHeight: 60, textAlignVertical: 'top' }]}
                placeholder="Any notes about this cycle..."
                placeholderTextColor={theme.colors.textMuted}
                value={notes}
                onChangeText={setNotes}
                multiline
              />
            </View>

            <TouchableOpacity
              style={[styles.saveButton, saving && { opacity: 0.6 }]}
              onPress={handleSave}
              disabled={saving}
              data-testid="save-cycle-btn"
            >
              {saving ? <ActivityIndicator size="small" color={theme.colors.background} /> : (
                <>
                  <Ionicons name="checkmark" size={20} color={theme.colors.background} />
                  <Text style={styles.saveButtonText}>Create Cycle</Text>
                </>
              )}
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>

      {/* Compound Picker */}
      <Modal visible={showCompoundPicker} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalFullContent, { maxHeight: '80%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Compound</Text>
              <TouchableOpacity onPress={() => { setShowCompoundPicker(false); setCompoundSearch(''); }}>
                <Ionicons name="close" size={24} color={theme.colors.text} />
              </TouchableOpacity>
            </View>
            <View style={styles.searchBar}>
              <Ionicons name="search" size={18} color={theme.colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search..."
                placeholderTextColor={theme.colors.textMuted}
                value={compoundSearch}
                onChangeText={setCompoundSearch}
                autoFocus
              />
            </View>
            <SectionList
              sections={modalSections}
              keyExtractor={(item) => item.id}
              style={{ flex: 1 }}
              keyboardShouldPersistTaps="handled"
              stickySectionHeadersEnabled
              renderSectionHeader={({ section: { title } }) => (
                <View style={[styles.pickSectionHeader, title === 'Oil-Based Injectables' && { borderTopWidth: 2, borderTopColor: theme.colors.warning + '40' }]}>
                  <Ionicons name={title === 'Oil-Based Injectables' ? 'fitness-outline' : 'flask-outline'} size={14} color={title === 'Oil-Based Injectables' ? theme.colors.warning : theme.colors.accent} />
                  <Text style={[styles.pickSectionHeaderText, title === 'Oil-Based Injectables' && { color: theme.colors.warning }]}>{title}</Text>
                </View>
              )}
              renderItem={({ item }) => {
                const already = compounds.find(c => c.compound_id === item.id);
                return (
                  <TouchableOpacity style={[styles.pickItem, already && { opacity: 0.4 }]} onPress={() => !already && addCompound(item)} disabled={!!already}>
                    <Text style={styles.pickItemName}>{item.name}</Text>
                    <Text style={styles.pickItemDose}>{item.common_dose_range}</Text>
                  </TouchableOpacity>
                );
              }}
              ListFooterComponent={<View style={{ height: 40 }} />}
            />
          </View>
        </View>
      </Modal>
    </Modal>
  );
}

// ============ CYCLE DETAIL / CALENDAR MODAL ============
function CycleDetailModal({ cycle, onClose }: { cycle: any; onClose: () => void }) {
  const [selectedWeek, setSelectedWeek] = useState(1);
  const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  // Get all injection events for selected week
  const weekEvents = useMemo(() => {
    const events: { day: number; compound: string; dose: string; color: string }[] = [];
    const colors = ['#00E5FF', '#FF6B6B', '#FFD93D', '#6BCB77', '#C084FC', '#F472B6', '#38BDF8'];
    cycle.compounds?.forEach((comp: any, idx: number) => {
      const days = getInjectionDaysForWeek(comp.frequency, selectedWeek, comp.start_week, comp.end_week);
      days.forEach(d => {
        events.push({
          day: d,
          compound: comp.compound_name,
          dose: `${comp.dose_amount}${comp.dose_unit}`,
          color: colors[idx % colors.length],
        });
      });
    });
    return events;
  }, [cycle, selectedWeek]);

  // Weekly summary
  const weeklySummary = useMemo(() => {
    return cycle.compounds?.map((comp: any, idx: number) => {
      const days = getInjectionDaysForWeek(comp.frequency, selectedWeek, comp.start_week, comp.end_week);
      const totalDose = days.length * comp.dose_amount;
      const totalVolume = comp.concentration > 0 ? (totalDose / comp.concentration) : 0;
      return { ...comp, injections: days.length, totalDose, totalVolume, active: days.length > 0 };
    }) || [];
  }, [cycle, selectedWeek]);

  return (
    <Modal visible={true} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalFullContent}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalTitle}>{cycle.name}</Text>
              <Text style={styles.modalSubtitle}>{cycle.duration_weeks} weeks - {cycle.start_date}</Text>
            </View>
            <TouchableOpacity onPress={onClose}><Ionicons name="close" size={24} color={theme.colors.text} /></TouchableOpacity>
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: theme.spacing.md, paddingBottom: 80 }} showsVerticalScrollIndicator={false}>
            {/* Week selector */}
            <Text style={styles.calLabel}>Select Week</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: theme.spacing.md }}>
              {Array.from({ length: cycle.duration_weeks }, (_, i) => i + 1).map((wk) => {
                const hasInjections = cycle.compounds?.some((c: any) => wk >= c.start_week && wk <= c.end_week);
                return (
                  <TouchableOpacity
                    key={wk}
                    style={[styles.weekPill, selectedWeek === wk && styles.weekPillActive, !hasInjections && styles.weekPillEmpty]}
                    onPress={() => setSelectedWeek(wk)}
                  >
                    <Text style={[styles.weekPillText, selectedWeek === wk && styles.weekPillTextActive]}>Wk {wk}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={styles.calDateRange}>{getWeekLabel(selectedWeek, cycle.start_date)}</Text>

            {/* Calendar Grid */}
            <View style={styles.calGrid}>
              {dayLabels.map((label, dayIdx) => {
                const dayEvents = weekEvents.filter(e => e.day === dayIdx);
                return (
                  <View key={dayIdx} style={styles.calDayCol}>
                    <Text style={styles.calDayLabel}>{label}</Text>
                    <View style={[styles.calDayCell, dayEvents.length > 0 && styles.calDayCellActive]}>
                      {dayEvents.length === 0 ? (
                        <Text style={styles.calDayEmpty}>-</Text>
                      ) : (
                        dayEvents.map((ev, k) => (
                          <View key={k} style={[styles.calEvent, { backgroundColor: ev.color + '20', borderLeftColor: ev.color }]}>
                            <Text style={[styles.calEventName, { color: ev.color }]} numberOfLines={1}>{ev.compound.split(' ')[0]}</Text>
                            <Text style={styles.calEventDose}>{ev.dose}</Text>
                          </View>
                        ))
                      )}
                    </View>
                  </View>
                );
              })}
            </View>

            {/* Weekly Summary */}
            <View style={styles.summarySection}>
              <Text style={styles.summaryTitle}>Week {selectedWeek} Summary</Text>
              {weeklySummary.map((comp: any, i: number) => (
                <View key={i} style={[styles.summaryRow, !comp.active && { opacity: 0.4 }]}>
                  <Text style={styles.summaryCompound}>{comp.compound_name}</Text>
                  <View style={styles.summaryDetails}>
                    <Text style={styles.summaryDetail}>{comp.injections}x</Text>
                    <Text style={styles.summaryDetail}>{comp.totalDose}{comp.dose_unit}/wk</Text>
                    {comp.totalVolume > 0 && <Text style={styles.summaryDetail}>{comp.totalVolume.toFixed(2)}mL</Text>}
                  </View>
                </View>
              ))}
            </View>

            {cycle.notes && (
              <View style={styles.notesSection}>
                <Ionicons name="document-text-outline" size={16} color={theme.colors.textMuted} />
                <Text style={styles.notesText}>{cycle.notes}</Text>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ============ STYLES ============
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  scroll: { flex: 1 },
  scrollContent: { padding: theme.spacing.md },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  // Sub-tabs
  subTabBar: {
    flexDirection: 'row', marginHorizontal: theme.spacing.md, marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.md, backgroundColor: theme.colors.card, borderRadius: theme.borderRadius.md,
    padding: 3,
  },
  subTabButton: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: theme.spacing.sm, borderRadius: theme.borderRadius.md - 2,
  },
  subTabActive: { backgroundColor: theme.colors.accent },
  subTabText: { color: theme.colors.textSecondary, fontSize: theme.fontSize.sm, fontWeight: '600' },
  subTabTextActive: { color: theme.colors.background },

  // Empty state
  emptyState: { alignItems: 'center', marginTop: 60, gap: theme.spacing.sm },
  emptyTitle: { color: theme.colors.text, fontSize: theme.fontSize.xl, fontWeight: '600' },
  emptySubtext: { color: theme.colors.textMuted, fontSize: theme.fontSize.md, textAlign: 'center' },

  // Buttons
  createButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: theme.colors.accent, borderRadius: theme.borderRadius.md,
    paddingVertical: theme.spacing.sm + 2, marginBottom: theme.spacing.md,
  },
  createButtonText: { color: theme.colors.background, fontSize: theme.fontSize.md, fontWeight: '600' },

  // Protocol cards
  protocolCard: {
    backgroundColor: theme.colors.card, borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md, marginBottom: theme.spacing.md,
  },
  protocolName: { color: theme.colors.text, fontSize: theme.fontSize.lg, fontWeight: '700', marginBottom: 2 },
  protocolSub: { color: theme.colors.textMuted, fontSize: theme.fontSize.sm, marginBottom: theme.spacing.sm },
  protocolPeptide: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: theme.spacing.xs,
    borderTopWidth: 1, borderTopColor: theme.colors.border,
  },
  protocolPeptideName: { color: theme.colors.text, fontSize: theme.fontSize.md, fontWeight: '500' },
  protocolPeptideDose: { color: theme.colors.textSecondary, fontSize: theme.fontSize.sm },
  logButton: { padding: theme.spacing.xs },

  // Cycle cards
  cycleCard: {
    backgroundColor: theme.colors.card, borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md, marginBottom: theme.spacing.md,
  },
  cycleCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cycleName: { color: theme.colors.text, fontSize: theme.fontSize.lg, fontWeight: '700' },
  cycleSub: { color: theme.colors.textMuted, fontSize: theme.fontSize.sm, marginTop: 2 },
  cycleCardActions: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  activeBadge: { backgroundColor: theme.colors.success + '20', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  activeBadgeText: { color: theme.colors.success, fontSize: 11, fontWeight: '700' },
  cycleCompounds: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: theme.spacing.sm },
  cycleCompoundChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: theme.colors.accent + '15', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12,
  },
  cycleCompoundChipText: { color: theme.colors.accent, fontSize: 12, fontWeight: '600' },
  cycleCompoundChipDose: { color: theme.colors.textSecondary, fontSize: 11 },
  cycleDate: { color: theme.colors.textMuted, fontSize: theme.fontSize.xs, marginTop: theme.spacing.sm },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  modalFullContent: {
    backgroundColor: theme.colors.card, borderTopLeftRadius: theme.borderRadius.xl,
    borderTopRightRadius: theme.borderRadius.xl, flex: 1, maxHeight: '92%',
  },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: theme.spacing.lg, borderBottomWidth: 1, borderBottomColor: theme.colors.border,
  },
  modalTitle: { color: theme.colors.text, fontSize: theme.fontSize.xl, fontWeight: '700' },
  modalSubtitle: { color: theme.colors.textMuted, fontSize: theme.fontSize.sm, marginTop: 2 },

  // Form fields
  formField: { marginBottom: theme.spacing.md },
  fieldLabel: { color: theme.colors.text, fontSize: theme.fontSize.sm, fontWeight: '600', marginBottom: 6 },
  fieldInput: {
    backgroundColor: theme.colors.background, borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md, color: theme.colors.text, fontSize: theme.fontSize.md,
    borderWidth: 1, borderColor: theme.colors.border,
  },

  // Compound cards in creator
  compoundCard: {
    backgroundColor: theme.colors.background, borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md, marginBottom: theme.spacing.sm,
    borderWidth: 1, borderColor: theme.colors.border,
  },
  compoundCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: theme.spacing.sm },
  compoundCardName: { color: theme.colors.accent, fontSize: theme.fontSize.md, fontWeight: '700' },
  miniField: { marginBottom: 4 },
  miniLabel: { color: theme.colors.textMuted, fontSize: 10, marginBottom: 2 },
  miniInput: {
    backgroundColor: theme.colors.card, borderRadius: 6, padding: 8,
    color: theme.colors.text, fontSize: theme.fontSize.sm, borderWidth: 1, borderColor: theme.colors.border,
  },
  freqRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: theme.spacing.xs },
  freqChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: theme.colors.card, borderWidth: 1, borderColor: theme.colors.border },
  freqChipActive: { backgroundColor: theme.colors.accent, borderColor: theme.colors.accent },
  freqChipText: { color: theme.colors.textSecondary, fontSize: 11, fontWeight: '600' },
  freqChipTextActive: { color: theme.colors.background },

  sectionDivider: {
    flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm,
    marginTop: theme.spacing.md, marginBottom: theme.spacing.sm,
    paddingBottom: theme.spacing.xs, borderBottomWidth: 1, borderBottomColor: theme.colors.border,
  },
  sectionDividerText: { color: theme.colors.accent, fontSize: theme.fontSize.sm, fontWeight: '700', textTransform: 'uppercase' },

  addCompoundButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    borderWidth: 1, borderColor: theme.colors.accent + '40', borderStyle: 'dashed',
    borderRadius: theme.borderRadius.md, paddingVertical: theme.spacing.md, marginBottom: theme.spacing.md,
  },
  addCompoundText: { color: theme.colors.accent, fontSize: theme.fontSize.md },

  saveButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: theme.colors.accent, borderRadius: theme.borderRadius.md,
    paddingVertical: theme.spacing.md, marginTop: theme.spacing.md,
  },
  saveButtonText: { color: theme.colors.background, fontSize: theme.fontSize.md, fontWeight: '700' },

  // Compound picker
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: theme.colors.background, margin: theme.spacing.md,
    borderRadius: theme.borderRadius.md, paddingHorizontal: theme.spacing.md,
  },
  searchInput: { flex: 1, padding: theme.spacing.sm, color: theme.colors.text, fontSize: theme.fontSize.md },
  pickSectionHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: theme.spacing.md, paddingVertical: 6,
    backgroundColor: theme.colors.background,
  },
  pickSectionHeaderText: { color: theme.colors.accent, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
  pickItem: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: theme.spacing.md, borderBottomWidth: 1, borderBottomColor: theme.colors.border,
  },
  pickItemName: { color: theme.colors.text, fontSize: theme.fontSize.md, fontWeight: '500' },
  pickItemDose: { color: theme.colors.textSecondary, fontSize: theme.fontSize.sm },

  // Calendar
  calLabel: { color: theme.colors.textMuted, fontSize: theme.fontSize.sm, marginBottom: 6 },
  calDateRange: { color: theme.colors.textSecondary, fontSize: theme.fontSize.sm, marginBottom: theme.spacing.md, textAlign: 'center' },
  calGrid: { flexDirection: 'row', gap: 4, marginBottom: theme.spacing.lg },
  calDayCol: { flex: 1, alignItems: 'center' },
  calDayLabel: { color: theme.colors.textMuted, fontSize: 10, fontWeight: '600', marginBottom: 4 },
  calDayCell: {
    width: '100%', minHeight: 70, backgroundColor: theme.colors.card,
    borderRadius: 8, padding: 4, gap: 3,
  },
  calDayCellActive: { borderWidth: 1, borderColor: theme.colors.accent + '30' },
  calDayEmpty: { color: theme.colors.textMuted, textAlign: 'center', marginTop: 20, fontSize: 12 },
  calEvent: { padding: 3, borderRadius: 4, borderLeftWidth: 2, paddingLeft: 5 },
  calEventName: { fontSize: 9, fontWeight: '700' },
  calEventDose: { color: theme.colors.textSecondary, fontSize: 8 },

  weekPill: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16,
    backgroundColor: theme.colors.card, marginRight: 6,
    borderWidth: 1, borderColor: theme.colors.border,
  },
  weekPillActive: { backgroundColor: theme.colors.accent, borderColor: theme.colors.accent },
  weekPillEmpty: { opacity: 0.5 },
  weekPillText: { color: theme.colors.textSecondary, fontSize: 12, fontWeight: '600' },
  weekPillTextActive: { color: theme.colors.background },

  // Summary
  summarySection: { marginTop: theme.spacing.md },
  summaryTitle: { color: theme.colors.text, fontSize: theme.fontSize.md, fontWeight: '700', marginBottom: theme.spacing.sm },
  summaryRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: theme.spacing.sm, borderBottomWidth: 1, borderBottomColor: theme.colors.border,
  },
  summaryCompound: { color: theme.colors.text, fontSize: theme.fontSize.sm, fontWeight: '600', flex: 1 },
  summaryDetails: { flexDirection: 'row', gap: theme.spacing.md },
  summaryDetail: { color: theme.colors.textSecondary, fontSize: theme.fontSize.sm },

  notesSection: {
    flexDirection: 'row', gap: theme.spacing.sm, marginTop: theme.spacing.lg,
    backgroundColor: theme.colors.card, borderRadius: theme.borderRadius.md, padding: theme.spacing.md,
  },
  notesText: { flex: 1, color: theme.colors.textSecondary, fontSize: theme.fontSize.sm },
});
