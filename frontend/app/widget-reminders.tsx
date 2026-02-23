import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
  RefreshControl,
  Switch,
  TextInput,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../src/utils/theme';
import { manualRemindersAPI, peptidesAPI, widgetAPI } from '../src/services/api';
import { syncWidgetData } from '../src/services/widgetSync';
import {
  scheduleDoseReminder,
  scheduleNudgeReminder,
  cancelPeptideNotifications,
} from '../src/services/notifications';

interface ManualReminder {
  id: string;
  peptide_name: string;
  peptide_id?: string;
  dose_mcg: number;
  dose_unit: string;
  reminder_time: string;
  days_of_week: number[];
  is_active: boolean;
}

interface Peptide {
  id: string;
  name: string;
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function WidgetRemindersScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reminders, setReminders] = useState<ManualReminder[]>([]);
  const [peptides, setPeptides] = useState<Peptide[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingReminder, setEditingReminder] = useState<ManualReminder | null>(null);
  const [widgetData, setWidgetData] = useState<any>(null);

  // Form state
  const [formPeptideName, setFormPeptideName] = useState('');
  const [formDose, setFormDose] = useState('');
  const [formUnit, setFormUnit] = useState('mcg');
  const [formTime, setFormTime] = useState('09:00');
  const [formDays, setFormDays] = useState([0, 1, 2, 3, 4, 5, 6]);
  const [showPeptideDropdown, setShowPeptideDropdown] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [remindersData, peptidesData, widgetDataResult] = await Promise.all([
        manualRemindersAPI.getAll(),
        peptidesAPI.getAll(),
        widgetAPI.getData(),
      ]);
      setReminders(remindersData);
      setPeptides(peptidesData);
      setWidgetData(widgetDataResult);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, []);

  const resetForm = () => {
    setFormPeptideName('');
    setFormDose('');
    setFormUnit('mcg');
    setFormTime('09:00');
    setFormDays([0, 1, 2, 3, 4, 5, 6]);
    setEditingReminder(null);
    setSearchQuery('');
  };

  const openEditModal = (reminder: ManualReminder) => {
    setEditingReminder(reminder);
    setFormPeptideName(reminder.peptide_name);
    setFormDose(reminder.dose_mcg.toString());
    setFormUnit(reminder.dose_unit);
    setFormTime(reminder.reminder_time);
    setFormDays(reminder.days_of_week);
    setShowAddModal(true);
  };

  const handleSave = async () => {
    if (!formPeptideName.trim()) {
      Alert.alert('Error', 'Please enter a peptide name');
      return;
    }
    if (!formDose || parseFloat(formDose) <= 0) {
      Alert.alert('Error', 'Please enter a valid dose');
      return;
    }
    if (formDays.length === 0) {
      Alert.alert('Error', 'Please select at least one day');
      return;
    }

    try {
      const data = {
        peptide_name: formPeptideName.trim(),
        dose_mcg: parseFloat(formDose),
        dose_unit: formUnit,
        reminder_time: formTime,
        days_of_week: formDays,
      };

      if (editingReminder) {
        await manualRemindersAPI.update(editingReminder.id, data);
      } else {
        await manualRemindersAPI.create(data);
      }

      // Schedule notification for this reminder
      if (Platform.OS !== 'web') {
        await scheduleDoseReminder(
          formPeptideName.trim(),
          parseFloat(formDose),
          formTime,
          'daily'
        );
      }

      // Sync widget data
      await syncWidgetData();

      setShowAddModal(false);
      resetForm();
      loadData();
    } catch (error) {
      console.error('Failed to save reminder:', error);
      Alert.alert('Error', 'Failed to save reminder');
    }
  };

  const handleDelete = async (reminder: ManualReminder) => {
    Alert.alert(
      'Delete Reminder',
      `Are you sure you want to delete the reminder for ${reminder.peptide_name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await manualRemindersAPI.delete(reminder.id);
              if (Platform.OS !== 'web') {
                await cancelPeptideNotifications(reminder.peptide_name);
              }
              await syncWidgetData();
              loadData();
            } catch (error) {
              console.error('Failed to delete reminder:', error);
              Alert.alert('Error', 'Failed to delete reminder');
            }
          },
        },
      ]
    );
  };

  const toggleReminderActive = async (reminder: ManualReminder) => {
    try {
      await manualRemindersAPI.update(reminder.id, { is_active: !reminder.is_active });
      if (Platform.OS !== 'web') {
        if (!reminder.is_active) {
          await scheduleDoseReminder(
            reminder.peptide_name,
            reminder.dose_mcg,
            reminder.reminder_time,
            'daily'
          );
        } else {
          await cancelPeptideNotifications(reminder.peptide_name);
        }
      }
      await syncWidgetData();
      loadData();
    } catch (error) {
      console.error('Failed to toggle reminder:', error);
    }
  };

  const toggleDay = (day: number) => {
    if (formDays.includes(day)) {
      setFormDays(formDays.filter(d => d !== day));
    } else {
      setFormDays([...formDays, day].sort());
    }
  };

  const formatTime = (time: string) => {
    const [hours, minutes] = time.split(':');
    const h = parseInt(hours);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${minutes} ${ampm}`;
  };

  const formatDays = (days: number[]) => {
    if (days.length === 7) return 'Every day';
    if (days.length === 5 && !days.includes(5) && !days.includes(6)) return 'Weekdays';
    if (days.length === 2 && days.includes(5) && days.includes(6)) return 'Weekends';
    return days.map(d => DAYS[d]).join(', ');
  };

  const filteredPeptides = peptides.filter(p =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Widget & Reminders</Text>
        <TouchableOpacity onPress={() => setShowAddModal(true)} style={styles.addButton}>
          <Ionicons name="add" size={24} color={theme.colors.accent} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.accent} />
        }
      >
        {/* Widget Preview */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Widget Preview</Text>
          <View style={styles.widgetPreview}>
            <View style={styles.widgetHeader}>
              <Ionicons name="timer" size={20} color={theme.colors.accent} />
              <Text style={styles.widgetLabel}>Next Dose</Text>
            </View>
            {widgetData?.next_dose ? (
              <>
                <Text style={styles.widgetPeptide}>{widgetData.next_dose.peptide_name}</Text>
                <Text style={styles.widgetDose}>
                  {widgetData.next_dose.dose_mcg} {widgetData.next_dose.dose_unit}
                </Text>
                <Text style={styles.widgetTime}>
                  {formatTime(widgetData.next_dose.reminder_time || '09:00')}
                </Text>
              </>
            ) : (
              <Text style={styles.widgetEmpty}>No doses scheduled</Text>
            )}
            <View style={styles.widgetStats}>
              <View style={styles.widgetStat}>
                <Ionicons name="flame" size={16} color={theme.colors.warning} />
                <Text style={styles.widgetStatText}>{widgetData?.current_streak || 0} streak</Text>
              </View>
              <View style={styles.widgetStat}>
                <Ionicons name="checkmark-circle" size={16} color={theme.colors.success} />
                <Text style={styles.widgetStatText}>{widgetData?.doses_remaining_today || 0} remaining</Text>
              </View>
            </View>
          </View>
          
          {Platform.OS === 'ios' && (
            <View style={styles.widgetInfo}>
              <Ionicons name="information-circle" size={18} color={theme.colors.accent} />
              <Text style={styles.widgetInfoText}>
                Long-press your home screen, tap +, and search "PepTrack" to add the widget.
              </Text>
            </View>
          )}
        </View>

        {/* Manual Reminders Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Manual Reminders</Text>
            <Text style={styles.sectionSubtitle}>
              Create custom reminders that sync with your widget
            </Text>
          </View>

          {reminders.length > 0 ? (
            reminders.map(reminder => (
              <TouchableOpacity
                key={reminder.id}
                style={styles.reminderCard}
                onPress={() => openEditModal(reminder)}
                activeOpacity={0.7}
              >
                <View style={styles.reminderMain}>
                  <View style={styles.reminderInfo}>
                    <Text style={styles.reminderName}>{reminder.peptide_name}</Text>
                    <Text style={styles.reminderDose}>
                      {reminder.dose_mcg} {reminder.dose_unit}
                    </Text>
                  </View>
                  <Switch
                    value={reminder.is_active}
                    onValueChange={() => toggleReminderActive(reminder)}
                    trackColor={{ false: theme.colors.border, true: theme.colors.accent }}
                    thumbColor={theme.colors.text}
                  />
                </View>
                <View style={styles.reminderDetails}>
                  <View style={styles.reminderDetail}>
                    <Ionicons name="time" size={14} color={theme.colors.accent} />
                    <Text style={styles.reminderDetailText}>{formatTime(reminder.reminder_time)}</Text>
                  </View>
                  <View style={styles.reminderDetail}>
                    <Ionicons name="calendar" size={14} color={theme.colors.textSecondary} />
                    <Text style={styles.reminderDetailText}>{formatDays(reminder.days_of_week)}</Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.deleteButton}
                  onPress={() => handleDelete(reminder)}
                >
                  <Ionicons name="trash-outline" size={18} color={theme.colors.error} />
                </TouchableOpacity>
              </TouchableOpacity>
            ))
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="alarm-outline" size={48} color={theme.colors.textMuted} />
              <Text style={styles.emptyText}>No manual reminders</Text>
              <Text style={styles.emptySubtext}>
                Create custom reminders for peptides not in your protocol
              </Text>
              <TouchableOpacity
                style={styles.createButton}
                onPress={() => setShowAddModal(true)}
              >
                <Text style={styles.createButtonText}>Add Reminder</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Info Section */}
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>How Widget Syncing Works</Text>
          <View style={styles.infoItem}>
            <Ionicons name="sync" size={16} color={theme.colors.accent} />
            <Text style={styles.infoText}>Widget updates automatically when you log doses</Text>
          </View>
          <View style={styles.infoItem}>
            <Ionicons name="timer" size={16} color={theme.colors.accent} />
            <Text style={styles.infoText}>Live countdown shows time until your next dose</Text>
          </View>
          <View style={styles.infoItem}>
            <Ionicons name="notifications" size={16} color={theme.colors.accent} />
            <Text style={styles.infoText}>Get notified when countdown reaches zero</Text>
          </View>
        </View>
      </ScrollView>

      {/* Add/Edit Modal */}
      <Modal
        visible={showAddModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          setShowAddModal(false);
          resetForm();
        }}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity
              onPress={() => {
                setShowAddModal(false);
                resetForm();
              }}
            >
              <Text style={styles.modalCancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>
              {editingReminder ? 'Edit Reminder' : 'Add Reminder'}
            </Text>
            <TouchableOpacity onPress={handleSave}>
              <Text style={styles.modalSave}>Save</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent}>
            {/* Peptide Name */}
            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Peptide / Compound</Text>
              <TouchableOpacity
                style={styles.dropdownButton}
                onPress={() => setShowPeptideDropdown(!showPeptideDropdown)}
              >
                <Text style={formPeptideName ? styles.dropdownText : styles.dropdownPlaceholder}>
                  {formPeptideName || 'Select or type name'}
                </Text>
                <Ionicons
                  name={showPeptideDropdown ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color={theme.colors.textSecondary}
                />
              </TouchableOpacity>

              {showPeptideDropdown && (
                <View style={styles.dropdown}>
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search or enter custom name..."
                    placeholderTextColor={theme.colors.textMuted}
                    value={searchQuery}
                    onChangeText={(text) => {
                      setSearchQuery(text);
                      setFormPeptideName(text);
                    }}
                  />
                  <ScrollView style={styles.dropdownList} nestedScrollEnabled>
                    {filteredPeptides.slice(0, 10).map(peptide => (
                      <TouchableOpacity
                        key={peptide.id}
                        style={styles.dropdownItem}
                        onPress={() => {
                          setFormPeptideName(peptide.name);
                          setSearchQuery(peptide.name);
                          setShowPeptideDropdown(false);
                        }}
                      >
                        <Text style={styles.dropdownItemText}>{peptide.name}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>

            {/* Dose */}
            <View style={styles.formRow}>
              <View style={[styles.formGroup, { flex: 2 }]}>
                <Text style={styles.formLabel}>Dose</Text>
                <TextInput
                  style={styles.input}
                  placeholder="250"
                  placeholderTextColor={theme.colors.textMuted}
                  keyboardType="numeric"
                  value={formDose}
                  onChangeText={setFormDose}
                />
              </View>
              <View style={[styles.formGroup, { flex: 1, marginLeft: 12 }]}>
                <Text style={styles.formLabel}>Unit</Text>
                <View style={styles.unitButtons}>
                  <TouchableOpacity
                    style={[styles.unitButton, formUnit === 'mcg' && styles.unitButtonActive]}
                    onPress={() => setFormUnit('mcg')}
                  >
                    <Text style={[styles.unitButtonText, formUnit === 'mcg' && styles.unitButtonTextActive]}>
                      mcg
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.unitButton, formUnit === 'mg' && styles.unitButtonActive]}
                    onPress={() => setFormUnit('mg')}
                  >
                    <Text style={[styles.unitButtonText, formUnit === 'mg' && styles.unitButtonTextActive]}>
                      mg
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Time */}
            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Reminder Time</Text>
              <View style={styles.timeInputContainer}>
                <TextInput
                  style={styles.timeInput}
                  placeholder="09:00"
                  placeholderTextColor={theme.colors.textMuted}
                  value={formTime}
                  onChangeText={setFormTime}
                  maxLength={5}
                />
                <Text style={styles.timeHint}>24-hour format (HH:MM)</Text>
              </View>
            </View>

            {/* Days */}
            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Repeat on</Text>
              <View style={styles.daysContainer}>
                {DAYS.map((day, index) => (
                  <TouchableOpacity
                    key={day}
                    style={[styles.dayButton, formDays.includes(index) && styles.dayButtonActive]}
                    onPress={() => toggleDay(index)}
                  >
                    <Text style={[styles.dayButtonText, formDays.includes(index) && styles.dayButtonTextActive]}>
                      {day}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.quickDays}>
                <TouchableOpacity
                  style={styles.quickDayButton}
                  onPress={() => setFormDays([0, 1, 2, 3, 4, 5, 6])}
                >
                  <Text style={styles.quickDayText}>Every day</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.quickDayButton}
                  onPress={() => setFormDays([0, 1, 2, 3, 4])}
                >
                  <Text style={styles.quickDayText}>Weekdays</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.quickDayButton}
                  onPress={() => setFormDays([0, 2, 4, 6])}
                >
                  <Text style={styles.quickDayText}>Every other day</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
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
  addButton: {
    padding: theme.spacing.xs,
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
  sectionHeader: {
    marginBottom: theme.spacing.md,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  sectionSubtitle: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: 4,
  },
  widgetPreview: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  widgetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  widgetLabel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    fontWeight: '500',
  },
  widgetPeptide: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xxl,
    fontWeight: 'bold',
  },
  widgetDose: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.lg,
    marginTop: 4,
  },
  widgetTime: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    marginTop: 8,
  },
  widgetEmpty: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.lg,
    textAlign: 'center',
    paddingVertical: theme.spacing.lg,
  },
  widgetStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  widgetStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  widgetStatText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  widgetInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: theme.colors.accentGlow,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginTop: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  widgetInfoText: {
    flex: 1,
    color: theme.colors.accent,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
  },
  reminderCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  reminderMain: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.sm,
  },
  reminderInfo: {
    flex: 1,
  },
  reminderName: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: '600',
  },
  reminderDose: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.sm,
  },
  reminderDetails: {
    flexDirection: 'row',
    gap: theme.spacing.lg,
  },
  reminderDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  reminderDetailText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
  },
  deleteButton: {
    position: 'absolute',
    top: theme.spacing.md,
    right: theme.spacing.md + 50,
    padding: theme.spacing.xs,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.xxl,
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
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
    textAlign: 'center',
    paddingHorizontal: theme.spacing.lg,
  },
  createButton: {
    backgroundColor: theme.colors.accent,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    marginTop: theme.spacing.md,
  },
  createButtonText: {
    color: theme.colors.background,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  infoCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.md,
  },
  infoTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
    marginBottom: theme.spacing.md,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  infoText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    flex: 1,
  },
  // Modal styles
  modalContainer: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  modalCancel: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
  },
  modalTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.lg,
    fontWeight: '600',
  },
  modalSave: {
    color: theme.colors.accent,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  modalContent: {
    flex: 1,
    padding: theme.spacing.md,
  },
  formGroup: {
    marginBottom: theme.spacing.lg,
  },
  formRow: {
    flexDirection: 'row',
  },
  formLabel: {
    color: theme.colors.text,
    fontSize: theme.fontSize.sm,
    fontWeight: '500',
    marginBottom: theme.spacing.sm,
  },
  input: {
    backgroundColor: theme.colors.inputBg,
    borderWidth: 1,
    borderColor: theme.colors.inputBorder,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
  },
  dropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.inputBg,
    borderWidth: 1,
    borderColor: theme.colors.inputBorder,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  dropdownText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
  },
  dropdownPlaceholder: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.md,
  },
  dropdown: {
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    marginTop: theme.spacing.sm,
    maxHeight: 200,
  },
  searchInput: {
    backgroundColor: theme.colors.inputBg,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
  },
  dropdownList: {
    maxHeight: 150,
  },
  dropdownItem: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  dropdownItemText: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
  },
  unitButtons: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  unitButton: {
    flex: 1,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.inputBg,
    borderWidth: 1,
    borderColor: theme.colors.inputBorder,
    alignItems: 'center',
  },
  unitButtonActive: {
    backgroundColor: theme.colors.accentGlow,
    borderColor: theme.colors.accent,
  },
  unitButtonText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    fontWeight: '500',
  },
  unitButtonTextActive: {
    color: theme.colors.accent,
  },
  timeInputContainer: {
    gap: 4,
  },
  timeInput: {
    backgroundColor: theme.colors.inputBg,
    borderWidth: 1,
    borderColor: theme.colors.inputBorder,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
  },
  timeHint: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
  },
  daysContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: theme.spacing.xs,
  },
  dayButton: {
    flex: 1,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.inputBg,
    borderWidth: 1,
    borderColor: theme.colors.inputBorder,
    alignItems: 'center',
  },
  dayButtonActive: {
    backgroundColor: theme.colors.accentGlow,
    borderColor: theme.colors.accent,
  },
  dayButtonText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
    fontWeight: '500',
  },
  dayButtonTextActive: {
    color: theme.colors.accent,
  },
  quickDays: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  quickDayButton: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    backgroundColor: theme.colors.glass,
    borderRadius: theme.borderRadius.full,
  },
  quickDayText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.xs,
  },
});
