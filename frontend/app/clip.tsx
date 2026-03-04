import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Linking,
} from 'react-native';

const ACCENT = '#00E676';
const BG = '#0D0D12';
const CARD = 'rgba(255,255,255,0.04)';
const BORDER = 'rgba(255,255,255,0.06)';
const TEXT = '#EEEEF0';
const TEXT_SEC = '#8888A0';
const TEXT_MUT = '#555570';

const POPULAR_PEPTIDES = [
  { name: 'BPC-157', typicalDose: '250-500mcg', vialSize: 5 },
  { name: 'Semaglutide', typicalDose: '250-1000mcg', vialSize: 5 },
  { name: 'Tirzepatide', typicalDose: '2500-5000mcg', vialSize: 10 },
  { name: 'TB-500', typicalDose: '2000-5000mcg', vialSize: 5 },
  { name: 'CJC-1295', typicalDose: '100-300mcg', vialSize: 2 },
  { name: 'Ipamorelin', typicalDose: '200-300mcg', vialSize: 5 },
  { name: 'AOD-9604', typicalDose: '300mcg', vialSize: 5 },
  { name: 'GHK-Cu', typicalDose: '200-600mcg', vialSize: 5 },
];

export default function AppClip() {
  const [vialMg, setVialMg] = useState('5');
  const [waterMl, setWaterMl] = useState('2');
  const [desiredDose, setDesiredDose] = useState('250');
  const [selectedPeptide, setSelectedPeptide] = useState('BPC-157');

  const concentration = useMemo(() => {
    const v = parseFloat(vialMg) || 0;
    const w = parseFloat(waterMl) || 0;
    if (w === 0) return 0;
    return (v * 1000) / w;
  }, [vialMg, waterMl]);

  const drawUnits = useMemo(() => {
    const dose = parseFloat(desiredDose) || 0;
    if (concentration === 0) return 0;
    return dose / concentration * 100;
  }, [desiredDose, concentration]);

  const drawMl = useMemo(() => {
    return drawUnits / 100;
  }, [drawUnits]);

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" />
      <ScrollView style={s.scroll} contentContainerStyle={s.content}>
        <View style={s.header}>
          <Text style={s.title}>PepTrack</Text>
          <Text style={s.subtitle}>Peptide Calculator</Text>
        </View>

        <View style={s.quickSelect}>
          <Text style={s.sectionLabel}>SELECT PEPTIDE</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipScroll}>
            {POPULAR_PEPTIDES.map(p => (
              <TouchableOpacity
                key={p.name}
                style={[s.chip, selectedPeptide === p.name && s.chipActive]}
                onPress={() => {
                  setSelectedPeptide(p.name);
                  setVialMg(String(p.vialSize));
                }}
              >
                <Text style={[s.chipText, selectedPeptide === p.name && s.chipTextActive]}>
                  {p.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>Reconstitution</Text>
          <Text style={s.cardDesc}>Mix your peptide with bacteriostatic water</Text>

          <View style={s.row}>
            <View style={s.field}>
              <Text style={s.fieldLabel}>Vial Size (mg)</Text>
              <TextInput
                style={s.input}
                value={vialMg}
                onChangeText={setVialMg}
                keyboardType="numeric"
                placeholderTextColor={TEXT_MUT}
              />
            </View>
            <View style={s.field}>
              <Text style={s.fieldLabel}>BAC Water (mL)</Text>
              <TextInput
                style={s.input}
                value={waterMl}
                onChangeText={setWaterMl}
                keyboardType="numeric"
                placeholderTextColor={TEXT_MUT}
              />
            </View>
          </View>

          <View style={s.resultBox}>
            <Text style={s.resultLabel}>CONCENTRATION</Text>
            <Text style={s.resultValue}>{concentration.toFixed(0)} mcg/unit</Text>
          </View>
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>Dosage</Text>
          <Text style={s.cardDesc}>Calculate your injection volume</Text>

          <View style={s.row}>
            <View style={[s.field, { flex: 1 }]}>
              <Text style={s.fieldLabel}>Desired Dose (mcg)</Text>
              <TextInput
                style={s.input}
                value={desiredDose}
                onChangeText={setDesiredDose}
                keyboardType="numeric"
                placeholderTextColor={TEXT_MUT}
              />
            </View>
          </View>

          <View style={[s.resultBox, { borderColor: ACCENT }]}>
            <Text style={s.resultLabel}>DRAW</Text>
            <Text style={[s.resultValue, { color: ACCENT, fontSize: 32 }]}>
              {drawUnits.toFixed(1)} units
            </Text>
            <Text style={s.resultSub}>{drawMl.toFixed(2)} mL on syringe</Text>
          </View>

          <View style={s.syringeVisual}>
            <View style={s.syringeTrack}>
              <View style={[s.syringeFill, { width: `${Math.min(drawUnits, 100)}%` }]} />
            </View>
            <View style={s.syringeMarks}>
              {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map(mark => (
                <Text key={mark} style={s.syringeMark}>{mark}</Text>
              ))}
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={s.ctaButton}
          onPress={() => {
            Linking.openURL('https://apps.apple.com/app/peptrack/id6670000000');
          }}
        >
          <Text style={s.ctaText}>Get Full App — Track Doses, Protocols & More</Text>
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },
  scroll: { flex: 1 },
  content: { padding: 20 },
  header: { alignItems: 'center', marginBottom: 24, marginTop: 8 },
  title: { fontSize: 28, fontWeight: '800', color: ACCENT, letterSpacing: 1 },
  subtitle: { fontSize: 14, color: TEXT_SEC, marginTop: 4 },
  quickSelect: { marginBottom: 20 },
  sectionLabel: { fontSize: 11, fontWeight: '700', color: TEXT_SEC, letterSpacing: 1.5, marginBottom: 10 },
  chipScroll: { flexDirection: 'row' },
  chip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    backgroundColor: CARD, borderWidth: 1, borderColor: BORDER, marginRight: 8,
  },
  chipActive: { backgroundColor: ACCENT, borderColor: ACCENT },
  chipText: { fontSize: 13, fontWeight: '600', color: TEXT_SEC },
  chipTextActive: { color: '#000' },
  card: {
    backgroundColor: CARD, borderRadius: 16, padding: 20,
    borderWidth: 1, borderColor: BORDER, marginBottom: 16,
  },
  cardTitle: { fontSize: 18, fontWeight: '700', color: TEXT },
  cardDesc: { fontSize: 13, color: TEXT_MUT, marginTop: 4, marginBottom: 16 },
  row: { flexDirection: 'row', gap: 12 },
  field: { flex: 1 },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: TEXT_SEC, marginBottom: 6 },
  input: {
    backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 10, padding: 12,
    fontSize: 18, fontWeight: '600', color: TEXT,
    borderWidth: 1, borderColor: BORDER,
  },
  resultBox: {
    marginTop: 16, padding: 16, borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1, borderColor: BORDER, alignItems: 'center',
  },
  resultLabel: { fontSize: 11, fontWeight: '700', color: TEXT_SEC, letterSpacing: 1.5 },
  resultValue: { fontSize: 24, fontWeight: '800', color: TEXT, marginTop: 4 },
  resultSub: { fontSize: 13, color: TEXT_SEC, marginTop: 4 },
  syringeVisual: { marginTop: 16 },
  syringeTrack: {
    height: 20, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 10,
    overflow: 'hidden',
  },
  syringeFill: { height: '100%', backgroundColor: ACCENT + '60', borderRadius: 10 },
  syringeMarks: {
    flexDirection: 'row', justifyContent: 'space-between', marginTop: 4, paddingHorizontal: 2,
  },
  syringeMark: { fontSize: 9, color: TEXT_MUT },
  ctaButton: {
    backgroundColor: ACCENT, borderRadius: 14, padding: 16, alignItems: 'center',
    marginTop: 8,
  },
  ctaText: { fontSize: 15, fontWeight: '700', color: '#000' },
});
