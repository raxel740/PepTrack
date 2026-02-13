import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { theme } from '../src/utils/theme';
import { peptidesAPI, onboardingAPI } from '../src/services/api';
import { useAuthStore } from '../src/store/authStore';
import { Peptide } from '../src/types';

type Step = 'using' | 'interested';

const CATEGORIES = ['All', 'Healing', 'Growth Hormone', 'Metabolic', 'Anti-Aging', 'Nootropic', 'Immune', 'Hormonal', 'Sleep', 'Cosmetic', 'Sexual Health', 'Therapeutic'];

export default function OnboardingScreen() {
  const router = useRouter();
  const { setUser } = useAuthStore();
  const [step, setStep] = useState<Step>('using');
  const [peptides, setPeptides] = useState<Peptide[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedUsing, setSelectedUsing] = useState<Set<string>>(new Set());
  const [selectedInterested, setSelectedInterested] = useState<Set<string>>(new Set());
  const [activeCategory, setActiveCategory] = useState('All');

  useEffect(() => {
    loadPeptides();
  }, []);

  const loadPeptides = async () => {
    try {
      const data = await peptidesAPI.getAll();
      setPeptides(data);
    } catch (error) {
      console.error('Failed to load peptides:', error);
    } finally {
      setLoading(false);
    }
  };

  const togglePeptide = (id: string) => {
    const currentSet = step === 'using' ? selectedUsing : selectedInterested;
    const setFn = step === 'using' ? setSelectedUsing : setSelectedInterested;
    const newSet = new Set(currentSet);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setFn(newSet);
  };

  const handleNext = () => {
    if (step === 'using') {
      setStep('interested');
      setActiveCategory('All');
    } else {
      handleSave();
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const userData = await onboardingAPI.save({
        selected_peptides: Array.from(selectedUsing),
        interested_peptides: Array.from(selectedInterested),
      });
      setUser(userData);
      router.replace('/(tabs)');
    } catch (error) {
      console.error('Failed to save onboarding:', error);
      router.replace('/(tabs)');
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = async () => {
    setSaving(true);
    try {
      const userData = await onboardingAPI.skip();
      setUser(userData);
    } catch (error) {
      console.error('Skip failed:', error);
    }
    router.replace('/(tabs)');
    setSaving(false);
  };

  const currentSet = step === 'using' ? selectedUsing : selectedInterested;

  const filteredPeptides = activeCategory === 'All'
    ? peptides
    : peptides.filter(p => p.category === activeCategory);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.stepIndicator}>
          <View style={[styles.stepDot, step === 'using' && styles.stepDotActive]} />
          <View style={[styles.stepLine, step === 'interested' && styles.stepLineActive]} />
          <View style={[styles.stepDot, step === 'interested' && styles.stepDotActive]} />
        </View>
        <Text style={styles.title}>
          {step === 'using' ? 'What are you currently taking?' : 'What are you interested in?'}
        </Text>
        <Text style={styles.subtitle}>
          {step === 'using'
            ? 'Select the peptides you are currently using'
            : 'Select peptides you want to learn more about'}
        </Text>
      </View>

      {/* Category Filter */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.categoryScroll}
        contentContainerStyle={styles.categoryContainer}
      >
        {CATEGORIES.map((cat) => (
          <TouchableOpacity
            key={cat}
            style={[styles.categoryChip, activeCategory === cat && styles.categoryChipActive]}
            onPress={() => setActiveCategory(cat)}
          >
            <Text style={[styles.categoryChipText, activeCategory === cat && styles.categoryChipTextActive]}>
              {cat}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Peptide Grid */}
      <ScrollView style={styles.peptideList} contentContainerStyle={styles.peptideGrid}>
        {filteredPeptides.map((peptide) => {
          const isSelected = currentSet.has(peptide.id);
          return (
            <TouchableOpacity
              key={peptide.id}
              style={[styles.peptideCard, isSelected && styles.peptideCardSelected]}
              onPress={() => togglePeptide(peptide.id)}
              activeOpacity={0.7}
            >
              <View style={styles.peptideCardHeader}>
                <Text style={[styles.peptideName, isSelected && styles.peptideNameSelected]} numberOfLines={1}>
                  {peptide.name}
                </Text>
                <Ionicons
                  name={isSelected ? 'checkmark-circle' : 'ellipse-outline'}
                  size={22}
                  color={isSelected ? theme.colors.accent : theme.colors.textMuted}
                />
              </View>
              <Text style={styles.peptideCategory}>{peptide.category}</Text>
              <Text style={styles.peptideDose} numberOfLines={1}>{peptide.common_dose_range}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Bottom Actions */}
      <View style={styles.bottomBar}>
        <View style={styles.selectionCount}>
          <Text style={styles.selectionCountText}>
            {currentSet.size} selected
          </Text>
        </View>
        <View style={styles.bottomActions}>
          {step === 'interested' && (
            <TouchableOpacity style={styles.backButton} onPress={() => { setStep('using'); setActiveCategory('All'); }}>
              <Ionicons name="arrow-back" size={20} color={theme.colors.text} />
              <Text style={styles.backButtonText}>Back</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.skipButton} onPress={handleSkip} disabled={saving}>
            <Text style={styles.skipButtonText}>Skip</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.nextButton, saving && styles.nextButtonDisabled]}
            onPress={handleNext}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator size="small" color={theme.colors.background} />
            ) : (
              <>
                <Text style={styles.nextButtonText}>
                  {step === 'using' ? 'Next' : 'Finish'}
                </Text>
                <Ionicons name={step === 'using' ? 'arrow-forward' : 'checkmark'} size={18} color={theme.colors.background} />
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
  },
  stepIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.lg,
  },
  stepDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: theme.colors.border,
  },
  stepDotActive: {
    backgroundColor: theme.colors.accent,
  },
  stepLine: {
    width: 40,
    height: 2,
    backgroundColor: theme.colors.border,
    marginHorizontal: theme.spacing.sm,
  },
  stepLineActive: {
    backgroundColor: theme.colors.accent,
  },
  title: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xxl,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    textAlign: 'center',
    marginTop: theme.spacing.xs,
  },
  categoryScroll: {
    maxHeight: 44,
    minHeight: 44,
  },
  categoryContainer: {
    paddingHorizontal: theme.spacing.md,
    gap: theme.spacing.sm,
    alignItems: 'center',
  },
  categoryChip: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  categoryChipActive: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
  categoryChipText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    fontWeight: '500',
  },
  categoryChipTextActive: {
    color: theme.colors.background,
    fontWeight: '600',
  },
  peptideList: {
    flex: 1,
    marginTop: theme.spacing.md,
  },
  peptideGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: theme.spacing.md,
    gap: theme.spacing.sm,
    paddingBottom: theme.spacing.lg,
  },
  peptideCard: {
    width: '48%',
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
  },
  peptideCardSelected: {
    borderColor: theme.colors.accent,
    backgroundColor: theme.colors.cardElevated,
  },
  peptideCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  peptideName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
    flex: 1,
    marginRight: 4,
  },
  peptideNameSelected: {
    color: theme.colors.accent,
  },
  peptideCategory: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginBottom: 2,
  },
  peptideDose: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  bottomBar: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  selectionCount: {
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  selectionCountText: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
  },
  bottomActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.card,
    gap: 4,
  },
  backButtonText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '500',
  },
  skipButton: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.card,
  },
  skipButtonText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    fontWeight: '500',
  },
  nextButton: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.accent,
    gap: 6,
  },
  nextButtonDisabled: {
    opacity: 0.7,
  },
  nextButtonText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.lg,
    fontWeight: '600',
  },
});
