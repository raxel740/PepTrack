import React, { useState, useEffect, useRef } from 'react';
import { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
  Dimensions,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { theme, useTheme } from '../src/utils/theme';
import { useAuthStore } from '../src/store/authStore';
import { useSubscriptionStore } from '../src/store/subscriptionStore';
import { peptidesAPI, authAPI, onboardingAPI } from '../src/services/api';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const ONBOARDING_COMPLETE_KEY = 'peptrack_onboarding_complete';

interface Peptide {
  id: string;
  name: string;
  category: string;
  description: string;
}

const FEATURES = [
  { icon: 'calculator', title: 'Smart Calculator', desc: 'Reconstitution & dosage calculator with visual syringe diagram' },
  { icon: 'calendar', title: 'Dose Tracking', desc: 'Log doses, build protocols, and track your schedule' },
  { icon: 'analytics', title: 'Analytics', desc: 'Adherence charts, streaks, and shareable progress cards' },
  { icon: 'people', title: 'Social', desc: 'Accountability with friends, motivations, and leaderboards' },
  { icon: 'flask', title: 'Side Effects & Blood Work', desc: 'Track side effects, blood markers, and injection sites' },
  { icon: 'sparkles', title: 'AI Insights', desc: 'Personalized analysis of your protocol and patterns' },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const t = useTheme();
  const styles = useMemo(() => makeOnboardingStyles(t.colors), [t]);
  const { user, updateProfile } = useAuthStore();
  const { purchaseSubscription, status: subStatus } = useSubscriptionStore();

  const [step, setStep] = useState(0); // 0: Welcome, 1: Features, 2: Subscription, 3: Peptide Selection
  const [peptides, setPeptides] = useState<Peptide[]>([]);
  const [selectedPeptides, setSelectedPeptides] = useState<string[]>([]);
  const [interestedPeptides, setInterestedPeptides] = useState<string[]>([]);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    loadPeptides();
  }, []);

  const loadPeptides = async () => {
    try {
      const data = await peptidesAPI.getAll();
      setPeptides(data);
    } catch {}
  };

  const animateStep = (next: number) => {
    Animated.timing(fadeAnim, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => {
      setStep(next);
      Animated.timing(fadeAnim, { toValue: 1, duration: 250, useNativeDriver: true }).start();
    });
  };

  const handleComplete = async () => {
    try {
      await onboardingAPI.save({ selected_peptides: selectedPeptides, interested_peptides: interestedPeptides });
      await AsyncStorage.setItem(ONBOARDING_COMPLETE_KEY, 'true');
    } catch {}
    router.replace('/(tabs)');
  };

  const handleSkip = async () => {
    try {
      await AsyncStorage.setItem(ONBOARDING_COMPLETE_KEY, 'true');
    } catch {}
    router.replace('/(tabs)');
  };

  const togglePeptide = (id: string, list: 'selected' | 'interested') => {
    if (list === 'selected') {
      setSelectedPeptides(prev => prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]);
    } else {
      setInterestedPeptides(prev => prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]);
    }
  };

  // Step indicators
  const totalSteps = 4;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Progress dots */}
      <View style={styles.progressRow}>
        {Array.from({ length: totalSteps }).map((_, i) => (
          <View key={i} style={[styles.progressDot, i === step && styles.progressDotActive, i < step && styles.progressDotDone]} />
        ))}
      </View>

      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        {/* Step 0: Welcome */}
        {step === 0 && (
          <View style={styles.stepContainer}>
            <View style={styles.heroIcon}>
              <Ionicons name="fitness" size={48} color={t.colors.accent} />
            </View>
            <Text style={styles.heroTitle}>Welcome to PepTrack</Text>
            <Text style={styles.heroSubtitle}>
              Your personal peptide protocol assistant. Track doses, analyze progress, and stay accountable.
            </Text>
            <View style={styles.heroFeatures}>
              <View style={styles.heroFeature}>
                <Ionicons name="checkmark-circle" size={18} color={t.colors.accent} />
                <Text style={styles.heroFeatureText}>Precise dosage calculations</Text>
              </View>
              <View style={styles.heroFeature}>
                <Ionicons name="checkmark-circle" size={18} color={t.colors.accent} />
                <Text style={styles.heroFeatureText}>Protocol tracking & reminders</Text>
              </View>
              <View style={styles.heroFeature}>
                <Ionicons name="checkmark-circle" size={18} color={t.colors.accent} />
                <Text style={styles.heroFeatureText}>AI-powered insights</Text>
              </View>
            </View>
            <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: t.colors.accent }]} onPress={() => animateStep(1)} data-testid="onboarding-next-0">
              <Text style={styles.primaryBtnText}>Get Started</Text>
              <Ionicons name="arrow-forward" size={18} color="#000" />
            </TouchableOpacity>
          </View>
        )}

        {/* Step 1: Feature Overview */}
        {step === 1 && (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>What You Can Do</Text>
            <Text style={styles.stepSubtitle}>Here's what PepTrack offers</Text>
            <ScrollView style={styles.featureList} showsVerticalScrollIndicator={false}>
              {FEATURES.map((f, i) => (
                <View key={i} style={styles.featureRow}>
                  <View style={[styles.featureIcon, { backgroundColor: t.colors.accent + '15' }]}>
                    <Ionicons name={f.icon as any} size={20} color={t.colors.accent} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.featureName}>{f.title}</Text>
                    <Text style={styles.featureDesc}>{f.desc}</Text>
                  </View>
                </View>
              ))}
            </ScrollView>
            <View style={styles.btnRow}>
              <TouchableOpacity style={styles.secondaryBtn} onPress={() => animateStep(0)}>
                <Ionicons name="arrow-back" size={16} color={t.colors.textSecondary} />
                <Text style={styles.secondaryBtnText}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: t.colors.accent, flex: 1 }]} onPress={() => animateStep(2)} data-testid="onboarding-next-1">
                <Text style={styles.primaryBtnText}>Continue</Text>
                <Ionicons name="arrow-forward" size={18} color="#000" />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Step 2: Subscription */}
        {step === 2 && (
          <View style={styles.stepContainer}>
            <View style={[styles.heroIcon, { backgroundColor: '#9C27B0' + '15' }]}>
              <Ionicons name="diamond" size={40} color="#9C27B0" />
            </View>
            <Text style={styles.stepTitle}>Unlock PepTrack Pro</Text>
            <Text style={styles.stepSubtitle}>Get the most out of your protocol</Text>

            <View style={styles.subCard}>
              <View style={styles.subPriceRow}>
                <Text style={styles.subPrice}>3.99</Text>
                <Text style={styles.subPeriod}>/month</Text>
              </View>
              <View style={styles.subFeatures}>
                {[
                  'AI-powered protocol insights',
                  'Unlimited dose history & analytics',
                  'Blood work & side effects tracking',
                  'Progress photo gallery',
                  'Priority support',
                ].map((f, i) => (
                  <View key={i} style={styles.subFeatureRow}>
                    <Ionicons name="checkmark" size={16} color={t.colors.accent} />
                    <Text style={styles.subFeatureText}>{f}</Text>
                  </View>
                ))}
              </View>
            </View>

            {subStatus === 'active' ? (
              <View style={[styles.primaryBtn, { backgroundColor: t.colors.accent }]}>
                <Ionicons name="checkmark-circle" size={18} color="#000" />
                <Text style={styles.primaryBtnText}>Subscribed</Text>
              </View>
            ) : (
              <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: t.colors.accent }]} onPress={purchaseSubscription} data-testid="subscribe-btn">
                <Ionicons name="logo-apple" size={18} color="#000" />
                <Text style={styles.primaryBtnText}>Subscribe with Apple</Text>
              </TouchableOpacity>
            )}

            <View style={styles.btnRow}>
              <TouchableOpacity style={styles.secondaryBtn} onPress={() => animateStep(1)}>
                <Ionicons name="arrow-back" size={16} color={t.colors.textSecondary} />
                <Text style={styles.secondaryBtnText}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.skipBtn} onPress={() => animateStep(3)} data-testid="skip-subscribe">
                <Text style={styles.skipBtnText}>{subStatus === 'active' ? 'Continue' : 'Maybe Later'}</Text>
                <Ionicons name="arrow-forward" size={14} color={t.colors.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={styles.legalText}>
              Subscription auto-renews monthly. Cancel anytime in Settings.
            </Text>
          </View>
        )}

        {/* Step 3: Peptide Selection */}
        {step === 3 && (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>Your Peptides</Text>
            <Text style={styles.stepSubtitle}>Select peptides you currently use or are interested in</Text>

            <ScrollView style={styles.peptideList} showsVerticalScrollIndicator={false}>
              {peptides.filter(p => p.category !== 'Oil-Based Injectable').slice(0, 20).map(p => {
                const isSelected = selectedPeptides.includes(p.id);
                const isInterested = interestedPeptides.includes(p.id);
                return (
                  <View key={p.id} style={styles.peptideRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.peptideName}>{p.name}</Text>
                      <Text style={styles.peptideCategory}>{p.category}</Text>
                    </View>
                    <TouchableOpacity
                      style={[styles.pepChip, isSelected && { backgroundColor: t.colors.accent + '20', borderColor: t.colors.accent }]}
                      onPress={() => togglePeptide(p.id, 'selected')}
                      data-testid={`select-${p.id}`}
                    >
                      <Text style={[styles.pepChipText, isSelected && { color: t.colors.accent }]}>Using</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.pepChip, isInterested && { backgroundColor: '#2196F3' + '20', borderColor: '#2196F3' }]}
                      onPress={() => togglePeptide(p.id, 'interested')}
                      data-testid={`interest-${p.id}`}
                    >
                      <Text style={[styles.pepChipText, isInterested && { color: '#2196F3' }]}>Interested</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </ScrollView>

            <View style={styles.btnRow}>
              <TouchableOpacity style={styles.secondaryBtn} onPress={() => animateStep(2)}>
                <Ionicons name="arrow-back" size={16} color={t.colors.textSecondary} />
                <Text style={styles.secondaryBtnText}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: t.colors.accent, flex: 1 }]} onPress={handleComplete} data-testid="onboarding-finish">
                <Text style={styles.primaryBtnText}>Finish Setup</Text>
                <Ionicons name="checkmark" size={18} color="#000" />
              </TouchableOpacity>
            </View>
            <TouchableOpacity onPress={handleSkip} style={{ alignSelf: 'center', marginTop: 8 }}>
              <Text style={styles.skipBtnText}>Skip for now</Text>
            </TouchableOpacity>
          </View>
        )}
      </Animated.View>
    </SafeAreaView>
  );
}

const makeOnboardingStyles = (c: any) => StyleSheet.create({
  container: { flex: 1, backgroundColor: c.background },
  progressRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingVertical: 16 },
  progressDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: c.border },
  progressDotActive: { backgroundColor: c.accent, width: 24 },
  progressDotDone: { backgroundColor: c.accent },
  content: { flex: 1, paddingHorizontal: 24 },
  stepContainer: { flex: 1, justifyContent: 'center' },
  heroIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(0,230,118,0.1)', alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 24 },
  heroTitle: { color: c.text, fontSize: 28, fontWeight: 'bold', textAlign: 'center' },
  heroSubtitle: { color: c.textSecondary, fontSize: 15, textAlign: 'center', marginTop: 10, lineHeight: 22, paddingHorizontal: 16 },
  heroFeatures: { marginTop: 32, gap: 12 },
  heroFeature: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroFeatureText: { color: c.text, fontSize: 15 },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 16, borderRadius: 12, marginTop: 32 },
  primaryBtnText: { color: '#000', fontSize: 16, fontWeight: '700' },
  secondaryBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 12, paddingHorizontal: 16 },
  secondaryBtnText: { color: c.textSecondary, fontSize: 14 },
  skipBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 12 },
  skipBtnText: { color: c.textMuted, fontSize: 13 },
  btnRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, gap: 12 },
  stepTitle: { color: c.text, fontSize: 24, fontWeight: 'bold', textAlign: 'center' },
  stepSubtitle: { color: c.textSecondary, fontSize: 14, textAlign: 'center', marginTop: 6, marginBottom: 20 },
  featureList: { flex: 1, marginVertical: 8 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.border },
  featureIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  featureName: { color: c.text, fontSize: 15, fontWeight: '600' },
  featureDesc: { color: c.textSecondary, fontSize: 12, marginTop: 2 },
  subCard: { backgroundColor: c.glass, borderWidth: 1, borderColor: c.glassBorder, borderRadius: 12, padding: 20, marginVertical: 16 },
  subPriceRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', marginBottom: 16 },
  subPrice: { color: c.text, fontSize: 42, fontWeight: 'bold' },
  subPeriod: { color: c.textSecondary, fontSize: 16, marginLeft: 4 },
  subFeatures: { gap: 10 },
  subFeatureRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  subFeatureText: { color: c.text, fontSize: 14 },
  legalText: { color: c.textMuted, fontSize: 10, textAlign: 'center', marginTop: 12 },
  peptideList: { flex: 1, marginVertical: 8 },
  peptideRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.border },
  peptideName: { color: c.text, fontSize: 14, fontWeight: '500' },
  peptideCategory: { color: c.textMuted, fontSize: 11, marginTop: 2 },
  pepChip: { borderWidth: 1, borderColor: c.border, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  pepChipText: { color: c.textSecondary, fontSize: 11, fontWeight: '600' },
});
