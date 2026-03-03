import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform, Modal, SectionList, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme, useTheme } from '../../src/utils/theme';
import { protocolsAPI, dosesAPI, peptidesAPI, cyclesAPI, stacksAPI } from '../../src/services/api';
import { takePhoto, pickPhoto, showPhotoOptions } from '../../src/services/photoService';
import { syncWidgetData } from '../../src/services/widgetSync';
import { Peptide } from '../../src/types';

type SubTab = 'protocols' | 'cycles';

const FREQ_OPTIONS = [
  { value: 'daily', label: 'Daily' },
  { value: 'eod', label: 'EOD' },
  { value: 'e3d', label: 'E3D' },
  { value: '2x_weekly', label: '2x/wk' },
  { value: 'weekly', label: 'Weekly' },
];

// ============ CYCLE TEMPLATES ============
const CYCLE_TEMPLATES = [
  {
    name: 'TRT Starter',
    desc: 'Basic testosterone replacement therapy',
    duration_weeks: 16,
    compounds: [
      { compound_id: '', compound_name: 'Testosterone Cypionate (Test C)', dose_amount: 75, dose_unit: 'mg', frequency: '2x_weekly', concentration: 200, start_week: 1, end_week: 16 },
    ],
  },
  {
    name: 'Healing Stack',
    desc: 'BPC-157 + TB-500 recovery',
    duration_weeks: 8,
    compounds: [
      { compound_id: '', compound_name: 'BPC-157', dose_amount: 250, dose_unit: 'mcg', frequency: 'daily', concentration: 0, start_week: 1, end_week: 8 },
      { compound_id: '', compound_name: 'TB-500', dose_amount: 2500, dose_unit: 'mcg', frequency: '2x_weekly', concentration: 0, start_week: 1, end_week: 8 },
    ],
  },
  {
    name: 'Beginner Bulk',
    desc: 'Test E only — first cycle',
    duration_weeks: 16,
    compounds: [
      { compound_id: '', compound_name: 'Testosterone Enanthate (Test E)', dose_amount: 250, dose_unit: 'mg', frequency: '2x_weekly', concentration: 250, start_week: 1, end_week: 16 },
    ],
  },
  {
    name: 'Recomp Blast',
    desc: 'Test E + Tren A — advanced',
    duration_weeks: 12,
    compounds: [
      { compound_id: '', compound_name: 'Testosterone Enanthate (Test E)', dose_amount: 250, dose_unit: 'mg', frequency: '2x_weekly', concentration: 250, start_week: 1, end_week: 12 },
      { compound_id: '', compound_name: 'Trenbolone Acetate (Tren A)', dose_amount: 75, dose_unit: 'mg', frequency: 'eod', concentration: 100, start_week: 1, end_week: 10 },
    ],
  },
  {
    name: 'Cut Cycle',
    desc: 'Test P + Masteron — lean & dry',
    duration_weeks: 10,
    compounds: [
      { compound_id: '', compound_name: 'Testosterone Propionate (Test P)', dose_amount: 50, dose_unit: 'mg', frequency: 'eod', concentration: 100, start_week: 1, end_week: 10 },
      { compound_id: '', compound_name: 'Drostanolone Propionate (Masteron P)', dose_amount: 50, dose_unit: 'mg', frequency: 'eod', concentration: 100, start_week: 1, end_week: 10 },
    ],
  },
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

function getWeekLabel(wk: number, startDate: string): string {
  const d = new Date(startDate);
  d.setDate(d.getDate() + (wk - 1) * 7);
  const e = new Date(d); e.setDate(e.getDate() + 6);
  const fmt = (x: Date) => `${x.getMonth() + 1}/${x.getDate()}`;
  return `${fmt(d)} — ${fmt(e)}`;
}

export default function ProtocolScreen() {
  const router = useRouter();
  const t = useTheme();
  const [subTab, setSubTab] = useState<SubTab>('protocols');
  const [protocols, setProtocols] = useState<any[]>([]);
  const [loadingProtocols, setLoadingProtocols] = useState(true);
  const [cycles, setCycles] = useState<any[]>([]);
  const [loadingCycles, setLoadingCycles] = useState(true);
  const [showCycleCreator, setShowCycleCreator] = useState(false);
  const [viewingCycle, setViewingCycle] = useState<any>(null);
  const [templateToClone, setTemplateToClone] = useState<any>(null);
  // Dose logging modal state
  const [showDoseModal, setShowDoseModal] = useState(false);
  const [doseToLog, setDoseToLog] = useState<{ protocolId: string; peptide: any } | null>(null);

  useFocusEffect(useCallback(() => { loadProtocols(); loadCycles(); }, []));

  const loadProtocols = async () => { try { setProtocols(await protocolsAPI.getAll()); } catch {} finally { setLoadingProtocols(false); } };
  const loadCycles = async () => { try { setCycles(await cyclesAPI.getAll()); } catch {} finally { setLoadingCycles(false); } };
  const deleteCycle = async (id: string) => { try { await cyclesAPI.delete(id); setCycles(p => p.filter(c => c.id !== id)); } catch { Alert.alert('Error', 'Failed to delete'); } };

  const openDoseModal = (protocolId: string, peptide: any) => {
    setDoseToLog({ protocolId, peptide });
    setShowDoseModal(true);
  };

  const cloneTemplate = (tmpl: any) => {
    setTemplateToClone(tmpl);
    setShowCycleCreator(true);
  };

  return (
    <SafeAreaView style={[s.container, { backgroundColor: t.colors.background }]} edges={['top']}>
      {/* Sharp glass sub-tabs */}
      <View style={s.subTabBar}>
        {(['protocols', 'cycles'] as SubTab[]).map(tab => (
          <TouchableOpacity key={tab} style={[s.subTab, subTab === tab && s.subTabActive]} onPress={() => setSubTab(tab)} data-testid={`sub-tab-${tab}`}>
            <Text style={[s.subTabText, subTab === tab && s.subTabTextActive]}>{tab === 'protocols' ? 'PROTOCOLS' : 'CYCLE BUILDER'}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {subTab === 'protocols' ? (
        <ProtocolsList protocols={protocols} loading={loadingProtocols} onLogDose={openDoseModal} router={router} />
      ) : (
        <CyclesList cycles={cycles} loading={loadingCycles} onDelete={deleteCycle} onView={setViewingCycle} onCreateNew={() => { setTemplateToClone(null); setShowCycleCreator(true); }} onCloneTemplate={cloneTemplate} />
      )}

      {showCycleCreator && <CycleCreatorModal visible onClose={() => { setShowCycleCreator(false); setTemplateToClone(null); }} onCreated={() => { setShowCycleCreator(false); setTemplateToClone(null); loadCycles(); }} template={templateToClone} />}
      {viewingCycle && <CycleDetailModal cycle={viewingCycle} onClose={() => setViewingCycle(null)} />}
      {showDoseModal && doseToLog && (
        <DoseLogModal
          visible={showDoseModal}
          protocolId={doseToLog.protocolId}
          peptide={doseToLog.peptide}
          onClose={() => { setShowDoseModal(false); setDoseToLog(null); }}
          onLogged={() => { setShowDoseModal(false); setDoseToLog(null); loadProtocols(); }}
        />
      )}
    </SafeAreaView>
  );
}

// ============ PROTOCOLS LIST ============
function ProtocolsList({ protocols, loading, onLogDose, router }: any) {
  const t = useTheme();
  if (loading) return <View style={s.center}><ActivityIndicator size="large" color={t.colors.accent} /></View>;
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={s.listContent} showsVerticalScrollIndicator={false}>
      <TouchableOpacity style={s.actionBtn} onPress={() => router.push('/protocol/create')} data-testid="create-protocol-btn">
        <Text style={s.actionBtnText}>+ New Protocol</Text>
      </TouchableOpacity>
      {protocols.length === 0 ? (
        <View style={s.empty}>
          <Ionicons name="flask-outline" size={36} color="#333" />
          <Text style={s.emptyTitle}>No Protocols</Text>
          <Text style={s.emptySub}>Create a protocol to start tracking doses</Text>
        </View>
      ) : (
        protocols.map((proto: any, i: number) => (
          <View key={proto.id} style={s.glassCard}>
            <Text style={s.cardTitle}>{proto.name}</Text>
            <Text style={s.cardMeta}>{proto.peptides?.length || 0} compounds</Text>
            {proto.peptides?.map((pep: any, j: number) => (
              <View key={j} style={s.cardRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.cardRowName}>{pep.peptide_name}</Text>
                  <Text style={s.cardRowSub}>{pep.dose_mcg} mcg — {pep.schedule_type}</Text>
                </View>
                <TouchableOpacity onPress={() => onLogDose(proto.id, pep)} hitSlop={12} data-testid={`log-dose-${j}`}>
                  <Ionicons name="checkmark-circle" size={22} color={t.colors.success} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        ))
      )}
      <View style={{ height: 100 }} />
    </ScrollView>
  );
}

// ============ CYCLES LIST + TEMPLATES ============
function CyclesList({ cycles, loading, onDelete, onView, onCreateNew, onCloneTemplate }: any) {
  const router = useRouter();
  const t = useTheme();
  if (loading) return <View style={s.center}><ActivityIndicator size="large" color={t.colors.accent} /></View>;
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={s.listContent} showsVerticalScrollIndicator={false}>
      {/* Stacking Presets Link */}
      <TouchableOpacity 
        style={[s.actionBtn, { backgroundColor: 'transparent', borderWidth: 1, borderColor: t.colors.accent }]} 
        onPress={() => router.push('/stacking-presets' as any)}
        data-testid="stacking-presets-btn"
      >
        <Ionicons name="layers" size={16} color={t.colors.accent} />
        <Text style={[s.actionBtnText, { color: t.colors.accent, marginLeft: 8 }]}>Stacking Presets</Text>
      </TouchableOpacity>

      {/* Templates */}
      <Text style={s.miniHead}>TEMPLATES</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 24 }}>
        {CYCLE_TEMPLATES.map((tmpl, i) => (
          <TouchableOpacity key={i} style={s.templateCard} onPress={() => onCloneTemplate(tmpl)} data-testid={`template-${i}`}>
            <Text style={s.templateName}>{tmpl.name}</Text>
            <Text style={s.templateDesc}>{tmpl.desc}</Text>
            <Text style={s.templateMeta}>{tmpl.duration_weeks}wk — {tmpl.compounds.length} compounds</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <TouchableOpacity style={s.actionBtn} onPress={onCreateNew} data-testid="create-cycle-btn">
        <Text style={s.actionBtnText}>+ New Cycle</Text>
      </TouchableOpacity>

      {cycles.length === 0 ? (
        <View style={s.empty}>
          <Ionicons name="calendar-outline" size={36} color="#333" />
          <Text style={s.emptyTitle}>No Cycles</Text>
          <Text style={s.emptySub}>Use a template or build from scratch</Text>
        </View>
      ) : (
        cycles.map((cycle: any, i: number) => (
          <TouchableOpacity key={cycle.id} style={s.glassCard} onPress={() => onView(cycle)} data-testid={`cycle-card-${i}`}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Text style={s.cardTitle}>{cycle.name}</Text>
                <Text style={s.cardMeta}>{cycle.duration_weeks}wk — {cycle.compounds?.length || 0} compounds</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                {cycle.is_active && <Text style={s.activeDot}>ACTIVE</Text>}
                <TouchableOpacity onPress={() => Alert.alert('Delete?', '', [{ text: 'Cancel' }, { text: 'Delete', style: 'destructive', onPress: () => onDelete(cycle.id) }])} hitSlop={12}>
                  <Ionicons name="trash-outline" size={16} color="#444" />
                </TouchableOpacity>
              </View>
            </View>
            <View style={s.compoundChips}>
              {cycle.compounds?.map((c: any, j: number) => (
                <View key={j} style={s.compChip}>
                  <Text style={s.compChipName}>{c.compound_name.split('(')[0].trim()}</Text>
                  <Text style={s.compChipDose}>{c.dose_amount}{c.dose_unit}</Text>
                </View>
              ))}
            </View>
            <Text style={s.cardDate}>{cycle.start_date}</Text>
          </TouchableOpacity>
        ))
      )}
      <View style={{ height: 100 }} />
    </ScrollView>
  );
}

// ============ CYCLE CREATOR MODAL ============
function CycleCreatorModal({ visible, onClose, onCreated, template }: { visible: boolean; onClose: () => void; onCreated: () => void; template?: any }) {
  const t = useTheme();
  const [name, setName] = useState(template?.name || '');
  const [durationWeeks, setDurationWeeks] = useState(String(template?.duration_weeks || 12));
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [compounds, setCompounds] = useState<any[]>(template?.compounds?.map((c: any) => ({ ...c })) || []);
  const [saving, setSaving] = useState(false);
  const [peptides, setPeptides] = useState<Peptide[]>([]);
  const [showPicker, setShowPicker] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => { peptidesAPI.getAll().then(setPeptides).catch(() => {}); }, []);

  const sections = useMemo(() => {
    const f = search ? peptides.filter(p => p.name.toLowerCase().includes(search.toLowerCase())) : peptides;
    const reg = f.filter(p => p.category !== 'Oil-Based Injectable');
    const oil = f.filter(p => p.category === 'Oil-Based Injectable');
    const out: { title: string; data: Peptide[] }[] = [];
    if (reg.length > 0) out.push({ title: 'Peptides', data: reg });
    if (oil.length > 0) out.push({ title: 'Oil-Based Injectables', data: oil });
    return out;
  }, [peptides, search]);

  const addCompound = (p: Peptide) => {
    if (compounds.find(c => c.compound_id === p.id)) return;
    const isOil = p.category === 'Oil-Based Injectable';
    setCompounds([...compounds, {
      compound_id: p.id, compound_name: p.name, dose_amount: 0,
      dose_unit: isOil ? 'mg' : 'mcg', frequency: isOil ? '2x_weekly' : 'daily',
      concentration: p.typical_concentration || 0, start_week: 1, end_week: parseInt(durationWeeks) || 12,
    }]);
    setShowPicker(false); setSearch('');
  };

  const updateComp = (i: number, k: string, v: any) => setCompounds(p => p.map((c, idx) => idx === i ? { ...c, [k]: v } : c));
  const removeComp = (i: number) => setCompounds(p => p.filter((_, idx) => idx !== i));

  const save = async () => {
    if (!name.trim()) { Alert.alert('Error', 'Enter a name'); return; }
    if (compounds.length === 0) { Alert.alert('Error', 'Add compounds'); return; }
    if (compounds.find(c => !c.dose_amount || c.dose_amount <= 0)) { Alert.alert('Error', 'Enter valid doses'); return; }
    setSaving(true);
    try {
      await cyclesAPI.create({ name: name.trim(), compounds, duration_weeks: parseInt(durationWeeks) || 12, start_date: startDate, notes: notes.trim() || undefined });
      onCreated();
    } catch { Alert.alert('Error', 'Failed to create'); }
    finally { setSaving(false); }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={s.modalOverlay}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.modalFull}>
          <View style={s.modalHead}>
            <Text style={s.modalTitle}>{template ? 'Clone Template' : 'New Cycle'}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={16}><Ionicons name="close" size={22} color="#777" /></TouchableOpacity>
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 100 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
            <View style={s.formRow}>
              <View style={{ flex: 2 }}>
                <Text style={s.formLabel}>NAME</Text>
                <TextInput style={s.formInput} placeholder="e.g., 12 Week Blast" placeholderTextColor="#333" value={name} onChangeText={setName} />
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={[s.formRow, { flex: 1 }]}>
                <Text style={s.formLabel}>WEEKS</Text>
                <TextInput style={s.formInput} keyboardType="number-pad" value={durationWeeks} onChangeText={setDurationWeeks} />
              </View>
              <View style={[s.formRow, { flex: 1 }]}>
                <Text style={s.formLabel}>START</Text>
                <TextInput style={s.formInput} placeholder="YYYY-MM-DD" placeholderTextColor="#333" value={startDate} onChangeText={setStartDate} />
              </View>
            </View>

            <View style={s.divider}>
              <View style={{ width: 3, height: 12, backgroundColor: t.colors.accent }} />
              <Text style={s.dividerText}>COMPOUNDS</Text>
            </View>

            {compounds.map((comp, i) => (
              <View key={i} style={s.compCard}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <Text style={s.compCardName}>{comp.compound_name}</Text>
                  <TouchableOpacity onPress={() => removeComp(i)} hitSlop={12}><Ionicons name="close" size={18} color="#555" /></TouchableOpacity>
                </View>
                <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                  <View style={[s.miniField, { flex: 1, minWidth: 80 }]}>
                    <Text style={s.miniLabel}>Dose ({comp.dose_unit})</Text>
                    <TextInput style={s.miniInput} keyboardType="decimal-pad" value={comp.dose_amount ? String(comp.dose_amount) : ''} onChangeText={v => updateComp(i, 'dose_amount', parseFloat(v) || 0)} />
                  </View>
                  {comp.concentration > 0 && (
                    <View style={[s.miniField, { flex: 1, minWidth: 80 }]}>
                      <Text style={s.miniLabel}>Conc</Text>
                      <TextInput style={s.miniInput} keyboardType="decimal-pad" value={comp.concentration ? String(comp.concentration) : ''} onChangeText={v => updateComp(i, 'concentration', parseFloat(v) || 0)} />
                    </View>
                  )}
                  <View style={[s.miniField, { flex: 1, minWidth: 60 }]}>
                    <Text style={s.miniLabel}>Weeks</Text>
                    <View style={{ flexDirection: 'row', gap: 4 }}>
                      <TextInput style={[s.miniInput, { flex: 1 }]} keyboardType="number-pad" value={String(comp.start_week)} onChangeText={v => updateComp(i, 'start_week', parseInt(v) || 1)} />
                      <TextInput style={[s.miniInput, { flex: 1 }]} keyboardType="number-pad" value={String(comp.end_week)} onChangeText={v => updateComp(i, 'end_week', parseInt(v) || 12)} />
                    </View>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', gap: 4, marginTop: 8 }}>
                  {FREQ_OPTIONS.map(opt => (
                    <TouchableOpacity key={opt.value} style={[s.freqPill, comp.frequency === opt.value && s.freqPillActive]} onPress={() => updateComp(i, 'frequency', opt.value)}>
                      <Text style={[s.freqPillText, comp.frequency === opt.value && s.freqPillTextActive]}>{opt.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ))}

            <TouchableOpacity style={s.addCompBtn} onPress={() => setShowPicker(true)} data-testid="add-compound-btn">
              <Ionicons name="add" size={16} color={t.colors.accent} />
              <Text style={{ color: t.colors.accent, fontSize: 13 }}>Add Compound</Text>
            </TouchableOpacity>

            <View style={s.formRow}>
              <Text style={s.formLabel}>NOTES</Text>
              <TextInput style={[s.formInput, { minHeight: 50, textAlignVertical: 'top' }]} placeholder="Optional..." placeholderTextColor="#333" value={notes} onChangeText={setNotes} multiline />
            </View>

            <TouchableOpacity style={[s.saveBtn, saving && { opacity: 0.5 }]} onPress={save} disabled={saving} data-testid="save-cycle-btn">
              <Text style={s.saveBtnText}>{saving ? 'Saving...' : 'Create Cycle'}</Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>

      <Modal visible={showPicker} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={[s.modalFull, { maxHeight: '80%' }]}>
            <View style={s.modalHead}>
              <Text style={s.modalTitle}>Add Compound</Text>
              <TouchableOpacity onPress={() => { setShowPicker(false); setSearch(''); }} hitSlop={16}><Ionicons name="close" size={22} color="#777" /></TouchableOpacity>
            </View>
            <View style={s.searchBar}>
              <Ionicons name="search" size={14} color="#444" />
              <TextInput style={s.searchInput} placeholder="Search..." placeholderTextColor="#444" value={search} onChangeText={setSearch} />
            </View>
            <SectionList
              sections={sections} keyExtractor={item => item.id} style={{ flex: 1 }}
              keyboardShouldPersistTaps="handled" stickySectionHeadersEnabled
              renderSectionHeader={({ section: { title } }) => (
                <View style={[s.pickHead, title === 'Oil-Based Injectables' && { borderTopWidth: 1, borderTopColor: '#2a2000' }]}>
                  <Text style={[s.pickHeadText, title === 'Oil-Based Injectables' && { color: t.colors.warning }]}>{title}</Text>
                </View>
              )}
              renderItem={({ item }) => {
                const already = compounds.find(c => c.compound_id === item.id);
                return (
                  <TouchableOpacity style={[s.pickItem, already && { opacity: 0.3 }]} onPress={() => !already && addCompound(item)} disabled={!!already}>
                    <Text style={s.pickItemName}>{item.name}</Text>
                    <Text style={s.pickItemDose}>{item.common_dose_range}</Text>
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

// ============ DOSE LOG MODAL WITH PHOTO ============
function DoseLogModal({ 
  visible, protocolId, peptide, onClose, onLogged 
}: { 
  visible: boolean; protocolId: string; peptide: any; onClose: () => void; onLogged: () => void; 
}) {
  const t = useTheme();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notes, setNotes] = useState('');

  const handleTakePhoto = async () => {
    const result = await takePhoto();
    if (result) setPhotoUri(result.uri);
  };

  const handlePickPhoto = async () => {
    const result = await pickPhoto();
    if (result) setPhotoUri(result.uri);
  };

  const handleAddPhoto = () => {
    showPhotoOptions(handleTakePhoto, handlePickPhoto);
  };

  const handleLogDose = async () => {
    setSaving(true);
    try {
      await dosesAPI.log({
        protocol_id: protocolId,
        peptide_id: peptide.peptide_id,
        peptide_name: peptide.peptide_name,
        dose_mcg: peptide.dose_mcg,
        photo_url: photoUri || undefined,
      });
      // Sync widget data after logging
      if (Platform.OS === 'ios') {
        await syncWidgetData();
      }
      Alert.alert('Dose Logged', `${peptide.peptide_name} dose has been logged successfully!`);
      onLogged();
    } catch (error) {
      Alert.alert('Error', 'Failed to log dose. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={s.modalOverlay}>
        <View style={[s.modalFull, { maxHeight: '75%' }]}>
          <View style={s.modalHead}>
            <Text style={s.modalTitle}>Log Dose</Text>
            <TouchableOpacity onPress={onClose} hitSlop={16}>
              <Ionicons name="close" size={22} color="#777" />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16 }} showsVerticalScrollIndicator={false}>
            {/* Dose Info Card */}
            <View style={s.doseInfoCard}>
              <Ionicons name="flask" size={32} color={t.colors.accent} />
              <View style={{ flex: 1 }}>
                <Text style={s.doseInfoName}>{peptide.peptide_name}</Text>
                <Text style={s.doseInfoAmount}>{peptide.dose_mcg} mcg</Text>
              </View>
            </View>

            {/* Photo Section */}
            <View style={s.photoSection}>
              <View style={s.photoHeader}>
                <Ionicons name="camera" size={16} color={t.colors.accent} />
                <Text style={s.formLabel}>ADD PHOTO (OPTIONAL)</Text>
              </View>
              
              {/* Photo Tip */}
              <View style={s.photoTip}>
                <Ionicons name="information-circle" size={16} color={t.colors.warning} />
                <Text style={s.photoTipText}>
                  Include your syringe with the dose drawn and the vial in the photo for accurate tracking
                </Text>
              </View>

              {photoUri ? (
                <View style={s.photoPreviewContainer}>
                  <Image source={{ uri: photoUri }} style={s.photoPreview} />
                  <TouchableOpacity style={s.removePhotoBtn} onPress={() => setPhotoUri(null)}>
                    <Ionicons name="close-circle" size={28} color={t.colors.error} />
                  </TouchableOpacity>
                  <TouchableOpacity style={s.retakePhotoBtn} onPress={handleAddPhoto}>
                    <Ionicons name="camera" size={16} color="#fff" />
                    <Text style={s.retakePhotoText}>Retake</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity style={s.addPhotoBtn} onPress={handleAddPhoto}>
                  <Ionicons name="camera-outline" size={32} color={t.colors.accent} />
                  <Text style={s.addPhotoText}>Tap to add photo</Text>
                  <Text style={s.addPhotoSubtext}>Camera or Gallery</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Notes Section */}
            <View style={s.formRow}>
              <Text style={s.formLabel}>NOTES (OPTIONAL)</Text>
              <TextInput
                style={[s.formInput, { height: 80, textAlignVertical: 'top' }]}
                placeholder="Any notes about this dose..."
                placeholderTextColor="#444"
                value={notes}
                onChangeText={setNotes}
                multiline
              />
            </View>

            {/* Log Button */}
            <TouchableOpacity
              style={[s.saveBtn, saving && { opacity: 0.6 }]}
              onPress={handleLogDose}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#000" />
              ) : (
                <Text style={s.saveBtnText}>LOG DOSE</Text>
              )}
            </TouchableOpacity>

            {/* Skip Photo Option */}
            <TouchableOpacity style={s.skipPhotoBtn} onPress={handleLogDose} disabled={saving}>
              <Text style={s.skipPhotoText}>Log without photo</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ============ CYCLE DETAIL / CALENDAR ============
function CycleDetailModal({ cycle, onClose }: { cycle: any; onClose: () => void }) {
  const t = useTheme();
  const [selectedWeek, setSelectedWeek] = useState(1);
  const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const colors = ['#00E676', '#FF6B6B', '#FFD93D', '#6BCB77', '#C084FC', '#F472B6', '#38BDF8'];

  const weekEvents = useMemo(() => {
    const events: { day: number; compound: string; dose: string; color: string }[] = [];
    cycle.compounds?.forEach((comp: any, idx: number) => {
      getInjectionDaysForWeek(comp.frequency, selectedWeek, comp.start_week, comp.end_week).forEach(d => {
        events.push({ day: d, compound: comp.compound_name, dose: `${comp.dose_amount}${comp.dose_unit}`, color: colors[idx % colors.length] });
      });
    });
    return events;
  }, [cycle, selectedWeek]);

  const summary = useMemo(() => {
    return cycle.compounds?.map((comp: any, idx: number) => {
      const days = getInjectionDaysForWeek(comp.frequency, selectedWeek, comp.start_week, comp.end_week);
      const total = days.length * comp.dose_amount;
      const vol = comp.concentration > 0 ? total / comp.concentration : 0;
      return { ...comp, inj: days.length, total, vol, active: days.length > 0, color: colors[idx % colors.length] };
    }) || [];
  }, [cycle, selectedWeek]);

  return (
    <Modal visible animationType="slide" transparent>
      <View style={s.modalOverlay}>
        <View style={s.modalFull}>
          <View style={s.modalHead}>
            <View>
              <Text style={s.modalTitle}>{cycle.name}</Text>
              <Text style={{ color: '#555', fontSize: 12, marginTop: 2 }}>{cycle.duration_weeks}wk — {cycle.start_date}</Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={16}><Ionicons name="close" size={22} color="#777" /></TouchableOpacity>
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
            {/* Week pills */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              {Array.from({ length: cycle.duration_weeks }, (_, i) => i + 1).map(wk => {
                const has = cycle.compounds?.some((c: any) => wk >= c.start_week && wk <= c.end_week);
                return (
                  <TouchableOpacity key={wk} style={[s.weekPill, selectedWeek === wk && s.weekPillActive, !has && { opacity: 0.3 }]} onPress={() => setSelectedWeek(wk)}>
                    <Text style={[s.weekPillText, selectedWeek === wk && s.weekPillTextActive]}>{wk}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={{ color: '#555', fontSize: 11, textAlign: 'center', marginBottom: 16 }}>{getWeekLabel(selectedWeek, cycle.start_date)}</Text>

            {/* Calendar grid */}
            <View style={s.calGrid}>
              {dayLabels.map((label, dayIdx) => {
                const dayEvts = weekEvents.filter(e => e.day === dayIdx);
                return (
                  <View key={dayIdx} style={s.calCol}>
                    <Text style={s.calDayLabel}>{label}</Text>
                    <View style={[s.calCell, dayEvts.length > 0 && { borderColor: 'rgba(255,255,255,0.06)' }]}>
                      {dayEvts.length === 0 ? <Text style={{ color: '#222', textAlign: 'center', marginTop: 16 }}>—</Text> : (
                        dayEvts.map((ev, k) => (
                          <View key={k} style={[s.calEvent, { borderLeftColor: ev.color, backgroundColor: ev.color + '08' }]}>
                            <Text style={{ color: ev.color, fontSize: 8, fontWeight: '700' }} numberOfLines={1}>{ev.compound.split(' ')[0]}</Text>
                            <Text style={{ color: '#555', fontSize: 7 }}>{ev.dose}</Text>
                          </View>
                        ))
                      )}
                    </View>
                  </View>
                );
              })}
            </View>

            {/* Summary */}
            <View style={s.summaryBox}>
              <Text style={s.miniHead}>WEEK {selectedWeek} SUMMARY</Text>
              {summary.map((c: any, i: number) => (
                <View key={i} style={[s.summaryRow, !c.active && { opacity: 0.3 }]}>
                  <View style={[s.summaryDot, { backgroundColor: c.color }]} />
                  <Text style={s.summaryName}>{c.compound_name}</Text>
                  <Text style={s.summaryVal}>{c.inj}x</Text>
                  <Text style={s.summaryVal}>{c.total}{c.dose_unit}/wk</Text>
                  {c.vol > 0 && <Text style={s.summaryVal}>{c.vol.toFixed(2)}mL</Text>}
                </View>
              ))}
            </View>

            {cycle.notes && (
              <View style={s.notesBox}>
                <Text style={{ color: '#555', fontSize: 12, lineHeight: 18 }}>{cycle.notes}</Text>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ============ STYLES — glass + sharp ============
const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: 16 },

  // Sub-tabs — sharp glass
  subTabBar: { flexDirection: 'row', marginHorizontal: 16, marginTop: 8, marginBottom: 16 },
  subTab: { flex: 1, paddingVertical: 10, alignItems: 'center', backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder },
  subTabActive: { backgroundColor: theme.colors.accent, borderColor: theme.colors.accent },
  subTabText: { color: '#666', fontSize: 11, fontWeight: '700', letterSpacing: 1.5 },
  subTabTextActive: { color: '#000' },

  // Shared
  actionBtn: { backgroundColor: theme.colors.accent, paddingVertical: 12, alignItems: 'center', marginBottom: 16, borderRadius: 12 },
  actionBtnText: { color: '#000', fontSize: 13, fontWeight: '700', letterSpacing: 0.5 },

  empty: { alignItems: 'center', marginTop: 48, gap: 8 },
  emptyTitle: { color: '#555', fontSize: 16, fontWeight: '600' },
  emptySub: { color: '#333', fontSize: 13 },

  miniHead: { color: '#555', fontSize: 10, fontWeight: '700', letterSpacing: 2, marginBottom: 10 },

  // Glass cards
  glassCard: { backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder, padding: 16, marginBottom: 10, borderRadius: 12 },
  cardTitle: { color: '#fff', fontSize: 15, fontWeight: '600' },
  cardMeta: { color: '#555', fontSize: 12, marginTop: 2, marginBottom: 8 },
  cardRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.03)' },
  cardRowName: { color: '#ccc', fontSize: 14 },
  cardRowSub: { color: '#555', fontSize: 12 },
  cardDate: { color: '#333', fontSize: 11, marginTop: 10 },
  activeDot: { color: theme.colors.success, fontSize: 10, fontWeight: '700', letterSpacing: 1 },

  compoundChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  compChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: 'rgba(0,230,118,0.06)', borderWidth: 1, borderColor: 'rgba(0,230,118,0.1)', borderRadius: 12 },
  compChipName: { color: theme.colors.accent, fontSize: 11, fontWeight: '600' },
  compChipDose: { color: '#555', fontSize: 10 },

  // Templates
  templateCard: {
    width: 160, backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder,
    padding: 14, marginRight: 10, borderRadius: 12,
  },
  templateName: { color: '#fff', fontSize: 13, fontWeight: '600', marginBottom: 4 },
  templateDesc: { color: '#555', fontSize: 11, marginBottom: 8, lineHeight: 15 },
  templateMeta: { color: theme.colors.accent, fontSize: 10, fontWeight: '600', letterSpacing: 0.5 },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'flex-end' },
  modalFull: { backgroundColor: '#0E0E0E', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)', flex: 1, maxHeight: '92%' },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.04)' },
  modalTitle: { color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },

  // Forms
  formRow: { marginBottom: 14 },
  formLabel: { color: '#555', fontSize: 10, fontWeight: '700', letterSpacing: 1.5, marginBottom: 6 },
  formInput: { backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder, padding: 12, color: '#fff', fontSize: 14, borderRadius: 12 },

  divider: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, marginBottom: 12 },
  dividerText: { color: '#555', fontSize: 10, fontWeight: '700', letterSpacing: 2 },

  compCard: { backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder, padding: 14, marginBottom: 8, borderRadius: 12 },
  compCardName: { color: theme.colors.accent, fontSize: 13, fontWeight: '700' },
  miniField: { marginBottom: 4 },
  miniLabel: { color: '#444', fontSize: 9, fontWeight: '600', marginBottom: 3, letterSpacing: 0.5 },
  miniInput: { backgroundColor: '#0A0A0A', borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)', padding: 8, color: '#fff', fontSize: 13, borderRadius: 12 },

  freqPill: { paddingHorizontal: 10, paddingVertical: 5, backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder, borderRadius: 12 },
  freqPillActive: { backgroundColor: theme.colors.accent, borderColor: theme.colors.accent },
  freqPillText: { color: '#666', fontSize: 10, fontWeight: '700' },
  freqPillTextActive: { color: '#000' },

  addCompBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderColor: 'rgba(0,230,118,0.15)', borderStyle: 'dashed', paddingVertical: 14, marginBottom: 16, borderRadius: 12 },

  saveBtn: { backgroundColor: theme.colors.accent, paddingVertical: 14, alignItems: 'center', marginTop: 12, borderRadius: 12 },
  saveBtnText: { color: '#000', fontSize: 14, fontWeight: '700', letterSpacing: 0.5 },

  // Picker
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.colors.glass, margin: 12, paddingHorizontal: 12, borderWidth: 1, borderColor: theme.colors.glassBorder, borderRadius: 12 },
  searchInput: { flex: 1, padding: 10, color: '#fff', fontSize: 14 },
  pickHead: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 6, backgroundColor: '#0A0A0A' },
  pickHeadText: { color: theme.colors.accent, fontSize: 10, fontWeight: '700', letterSpacing: 1.5 },
  pickItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.03)' },
  pickItemName: { color: '#ccc', fontSize: 13 },
  pickItemDose: { color: '#555', fontSize: 12 },

  // Calendar
  calGrid: { flexDirection: 'row', gap: 3, marginBottom: 20 },
  calCol: { flex: 1, alignItems: 'center' },
  calDayLabel: { color: '#444', fontSize: 9, fontWeight: '700', marginBottom: 4, letterSpacing: 0.5 },
  calCell: { width: '100%', minHeight: 60, backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: 'rgba(255,255,255,0.03)', padding: 3, gap: 2, borderRadius: 6 },
  calEvent: { padding: 3, borderLeftWidth: 2, paddingLeft: 4, borderRadius: 4 },

  weekPill: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder, marginRight: 5, borderRadius: 12 },
  weekPillActive: { backgroundColor: theme.colors.accent, borderColor: theme.colors.accent },
  weekPillText: { color: '#666', fontSize: 12, fontWeight: '700' },
  weekPillTextActive: { color: '#000' },

  summaryBox: { backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder, padding: 16, marginBottom: 12, borderRadius: 12 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.03)' },
  summaryDot: { width: 6, height: 6, borderRadius: 3 },
  summaryName: { color: '#ccc', fontSize: 12, flex: 1 },
  summaryVal: { color: '#666', fontSize: 12 },

  notesBox: { backgroundColor: theme.colors.glass, borderWidth: 1, borderColor: theme.colors.glassBorder, padding: 14, borderRadius: 4 },

  // Dose Log Modal Styles
  doseInfoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    padding: 16,
    marginBottom: 20,
    borderRadius: 4,
  },
  doseInfoName: { color: '#fff', fontSize: 18, fontWeight: '700' },
  doseInfoAmount: { color: theme.colors.accent, fontSize: 14, marginTop: 2 },

  photoSection: { marginBottom: 20 },
  photoHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  photoTip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(255,193,7,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,193,7,0.15)',
    padding: 12,
    marginBottom: 12,
    borderRadius: 4,
  },
  photoTipText: { flex: 1, color: theme.colors.warning, fontSize: 12, lineHeight: 18 },

  addPhotoBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderStyle: 'dashed',
    padding: 32,
    borderRadius: 4,
    gap: 8,
  },
  addPhotoText: { color: theme.colors.accent, fontSize: 14, fontWeight: '600' },
  addPhotoSubtext: { color: '#555', fontSize: 11 },

  photoPreviewContainer: { position: 'relative' },
  photoPreview: {
    width: '100%',
    height: 200,
    backgroundColor: '#111',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  removePhotoBtn: { position: 'absolute', top: 8, right: 8 },
  retakePhotoBtn: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
  },
  retakePhotoText: { color: '#fff', fontSize: 12 },

  skipPhotoBtn: { alignItems: 'center', paddingVertical: 16 },
  skipPhotoText: { color: '#555', fontSize: 13 },
});
