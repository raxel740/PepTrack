import React, { useState, useEffect, useRef } from 'react';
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
  RefreshControl,
  ActivityIndicator,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons'
import { theme } from '../src/utils/theme';
import { peptideRequestsAPI } from '../src/services/api';
import { PeptideRequest } from '../src/types';
import { useAuthStore } from '../src/store/authStore';

const CATEGORIES = [
  'Healing',
  'Metabolic',
  'Growth Hormone',
  'Anti-Aging',
  'Nootropic',
  'Sexual Health',
  'Other',
];

export default function PeptideRequestScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [view, setView] = useState<'form' | 'requests'>('requests');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  
  // Form state
  const [peptideName, setPeptideName] = useState('');
  const [description, setDescription] = useState('');
  const [doseRange, setDoseRange] = useState('');
  const [category, setCategory] = useState('');
  const [notes, setNotes] = useState('');
  
  // Requests state
  const [myRequests, setMyRequests] = useState<PeptideRequest[]>([]);
  const [pendingRequests, setPendingRequests] = useState<PeptideRequest[]>([]);
  const [totalPending, setTotalPending] = useState(0);

  useEffect(() => {
    loadRequests();
  }, []);

  const loadRequests = async () => {
    try {
      const [myData, allPending] = await Promise.all([
        peptideRequestsAPI.getMyRequests(),
        peptideRequestsAPI.getAllPending(),
      ]);
      setMyRequests(myData.my_requests);
      setTotalPending(myData.total_pending);
      setPendingRequests(allPending);
    } catch (error) {
      console.error('Failed to load requests:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadRequests();
    setRefreshing(false);
  };

  const handleSubmit = async () => {
    if (!peptideName.trim()) {
      Alert.alert('Error', 'Please enter the peptide name');
      return;
    }

    setSubmitting(true);
    try {
      await peptideRequestsAPI.submit({
        peptide_name: peptideName.trim(),
        description: description.trim() || undefined,
        common_dose_range: doseRange.trim() || undefined,
        category: category || undefined,
        notes: notes.trim() || undefined,
      });
      
      Alert.alert('Success', 'Your peptide request has been submitted! It will be reviewed soon.');
      
      // Reset form
      setPeptideName('');
      setDescription('');
      setDoseRange('');
      setCategory('');
      setNotes('');
      setView('requests');
      await loadRequests();
    } catch (error: any) {
      const message = error.response?.data?.detail || 'Failed to submit request';
      Alert.alert('Error', message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpvote = async (requestId: string) => {
    try {
      await peptideRequestsAPI.upvote(requestId);
      await loadRequests();
    } catch (error) {
      console.error('Failed to upvote:', error);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved': return theme.colors.success;
      case 'rejected': return theme.colors.error;
      default: return theme.colors.warning;
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.accent} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Request Peptide</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* View Toggle */}
      <View style={styles.toggleContainer}>
        <TouchableOpacity
          style={[styles.toggleButton, view === 'requests' && styles.toggleButtonActive]}
          onPress={() => setView('requests')}
        >
          <Text style={[styles.toggleText, view === 'requests' && styles.toggleTextActive]}>
            Community Requests
          </Text>
          {totalPending > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{totalPending}</Text>
            </View>
          )}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleButton, view === 'form' && styles.toggleButtonActive]}
          onPress={() => setView('form')}
        >
          <Ionicons 
            name="add-circle" 
            size={18} 
            color={view === 'form' ? theme.colors.background : theme.colors.textSecondary} 
          />
          <Text style={[styles.toggleText, view === 'form' && styles.toggleTextActive]}>
            New Request
          </Text>
        </TouchableOpacity>
      </View>

      {view === 'form' ? (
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
            showsVerticalScrollIndicator={true}
          >
            <View style={styles.infoCard}>
              <Ionicons name="information-circle" size={20} color={theme.colors.accent} />
              <Text style={styles.infoText}>
                Cannot find a peptide in our database? Request it here and we&apos;ll review your submission. 
                Provide as much information as you can to help us add it quickly.
              </Text>
            </View>

            <View style={styles.formSection}>
              <Text style={styles.label}>Peptide Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., Tesamorelin, AOD-9604"
                placeholderTextColor={theme.colors.textMuted}
                value={peptideName}
                onChangeText={setPeptideName}
              />
            </View>

            <View style={styles.formSection}>
              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Brief description of what this peptide does..."
                placeholderTextColor={theme.colors.textMuted}
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={3}
              />
            </View>

            <View style={styles.formSection}>
              <Text style={styles.label}>Common Dose Range</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., 100-300 mcg"
                placeholderTextColor={theme.colors.textMuted}
                value={doseRange}
                onChangeText={setDoseRange}
              />
            </View>

            <View style={styles.formSection}>
              <Text style={styles.label}>Category</Text>
              <View style={styles.categoryGrid}>
                {CATEGORIES.map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.categoryButton, category === cat && styles.categoryButtonActive]}
                    onPress={() => setCategory(category === cat ? '' : cat)}
                  >
                    <Text style={[styles.categoryText, category === cat && styles.categoryTextActive]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.formSection}>
              <Text style={styles.label}>Additional Notes</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Any other relevant information (timing, frequency, storage, etc.)"
                placeholderTextColor={theme.colors.textMuted}
                value={notes}
                onChangeText={setNotes}
                multiline
                numberOfLines={3}
              />
            </View>

            <TouchableOpacity
              style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
              onPress={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color={theme.colors.background} />
              ) : (
                <>
                  <Ionicons name="send" size={20} color={theme.colors.background} />
                  <Text style={styles.submitButtonText}>Submit Request</Text>
                </>
              )}
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.accent} />
          }
        >
          {/* My Requests Section */}
          {myRequests.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>My Requests</Text>
              {myRequests.map((request) => (
                <View key={request.id} style={styles.requestCard}>
                  <View style={styles.requestHeader}>
                    <Text style={styles.requestName}>{request.peptide_name}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(request.status) + '20' }]}>
                      <Text style={[styles.statusText, { color: getStatusColor(request.status) }]}>
                        {request.status.charAt(0).toUpperCase() + request.status.slice(1)}
                      </Text>
                    </View>
                  </View>
                  {request.description && (
                    <Text style={styles.requestDescription}>{request.description}</Text>
                  )}
                  {request.category && (
                    <View style={styles.requestMeta}>
                      <Ionicons name="pricetag" size={12} color={theme.colors.textMuted} />
                      <Text style={styles.requestMetaText}>{request.category}</Text>
                    </View>
                  )}
                </View>
              ))}
            </>
          )}

          {/* Community Requests Section */}
          <Text style={styles.sectionTitle}>Community Requests</Text>
          {pendingRequests.length > 0 ? (
            pendingRequests.map((request) => {
              const upvotes = request.upvotes || [];
              const hasUpvoted = user && upvotes.includes(user.id);
              
              return (
                <View key={request.id} style={styles.requestCard}>
                  <View style={styles.requestHeader}>
                    <View style={styles.requestInfo}>
                      <Text style={styles.requestName}>{request.peptide_name}</Text>
                    </View>
                    <TouchableOpacity
                      style={[styles.upvoteButton, hasUpvoted && styles.upvoteButtonActive]}
                      onPress={() => handleUpvote(request.id)}
                    >
                      <Ionicons
                        name={hasUpvoted ? 'arrow-up' : 'arrow-up-outline'}
                        size={18}
                        color={hasUpvoted ? theme.colors.accent : theme.colors.textSecondary}
                      />
                      <Text style={[styles.upvoteCount, hasUpvoted && styles.upvoteCountActive]}>
                        {upvotes.length}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  {request.description && (
                    <Text style={styles.requestDescription}>{request.description}</Text>
                  )}
                  <View style={styles.requestFooter}>
                    {request.category && (
                      <View style={styles.requestMeta}>
                        <Ionicons name="pricetag" size={12} color={theme.colors.textMuted} />
                        <Text style={styles.requestMetaText}>{request.category}</Text>
                      </View>
                    )}
                    {request.common_dose_range && (
                      <View style={styles.requestMeta}>
                        <Ionicons name="flask" size={12} color={theme.colors.textMuted} />
                        <Text style={styles.requestMetaText}>{request.common_dose_range}</Text>
                      </View>
                    )}
                  </View>
                </View>
              );
            })
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="flask-outline" size={48} color={theme.colors.textMuted} />
              <Text style={styles.emptyText}>No pending requests</Text>
              <Text style={styles.emptySubtext}>Be the first to request a new peptide!</Text>
            </View>
          )}
        </ScrollView>
      )}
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
    backgroundColor: theme.colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  backButton: {
    padding: theme.spacing.xs,
  },
  headerTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: 'bold',
  },
  toggleContainer: {
    flexDirection: 'row',
    margin: theme.spacing.md,
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: 4,
  },
  toggleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.sm,
    gap: theme.spacing.xs,
  },
  toggleButtonActive: {
    backgroundColor: theme.colors.accent,
  },
  toggleText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
  },
  toggleTextActive: {
    color: theme.colors.background,
  },
  badge: {
    backgroundColor: theme.colors.error,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    minWidth: 18,
    alignItems: 'center',
  },
  badgeText: {
    color: theme.colors.text,
    fontSize: 10,
    fontWeight: 'bold',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: theme.spacing.md,
    paddingBottom: 120, // Extra padding for keyboard
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: theme.colors.accent + '15',
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  infoText: {
    flex: 1,
    color: theme.colors.accent,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
  },
  formSection: {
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
    fontSize: theme.fontSize.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  categoryButton: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  categoryButtonActive: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
  categoryText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
  },
  categoryTextActive: {
    color: theme.colors.background,
    fontWeight: '600',
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.accent,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.lg,
    fontWeight: '600',
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
    marginBottom: theme.spacing.md,
    marginTop: theme.spacing.md,
  },
  requestCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  requestHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  requestInfo: {
    flex: 1,
  },
  requestName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: '600',
  },
  statusBadge: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.sm,
  },
  statusText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
  },
  requestDescription: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.sm,
    lineHeight: 20,
  },
  requestFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.md,
    marginTop: theme.spacing.sm,
  },
  requestMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  requestMetaText: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
  },
  upvoteButton: {
    alignItems: 'center',
    padding: theme.spacing.sm,
    borderRadius: theme.borderRadius.sm,
    backgroundColor: theme.colors.cardElevated,
  },
  upvoteButtonActive: {
    backgroundColor: theme.colors.accent + '20',
  },
  upvoteCount: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
    marginTop: 2,
  },
  upvoteCountActive: {
    color: theme.colors.accent,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.xxl,
  },
  emptyText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    marginTop: theme.spacing.md,
  },
  emptySubtext: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    marginTop: theme.spacing.xs,
  },
});
