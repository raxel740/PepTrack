import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { theme, useTheme } from '../../src/utils/theme';
import { vialsAPI, costsAPI, stacksAPI, peptidesAPI } from '../../src/services/api';
import { AnimatedCard } from '../../src/utils/animations';

interface Vial {
  id: string;
  peptide_id: string;
  peptide_name: string;
  total_amount_mg: number;
  remaining_amount_mg: number;
  cost?: number;
  purchase_date?: string;
  expiry_date?: string;
  reconstitution_ml?: number;
  concentration_mcg_per_ml?: number;
  notes?: string;
  is_active: boolean;
}

interface Stack {
  id: string;
  name: string;
  description?: string;
  peptides: Array<{
    peptide_id: string;
    peptide_name: string;
    dose_mcg: number;
    frequency: string;
  }>;
  category?: string;
}

interface CostSummary {
  total_spent: number;
  monthly_average: number;
  cost_per_dose_average: number;
  by_peptide: Record<string, number>;
}

interface Peptide {
  id: string;
  name: string;
  category: string;
}

function StatCard({ icon, iconColor, value, label, prefix = '' }: { 
  icon: string; iconColor: string; value: number | string; label: string; prefix?: string; 
}) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIconBox, { backgroundColor: iconColor + '15' }]}>
        <Ionicons name={icon as any} size={18} color={iconColor} />
      </View>
      <Text style={styles.statValue}>{prefix}{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function VialCard({ vial, onEdit, onDelete }: { vial: Vial; onEdit: () => void; onDelete: () => void }) {
  const t = useTheme();
  const remainingPct = (vial.remaining_amount_mg / vial.total_amount_mg) * 100;
  const isLow = remainingPct < 20;
  const barColor = isLow ? theme.colors.error : remainingPct < 50 ? theme.colors.warning : t.colors.accent;
  
  return (
    <View style={styles.vialCard}>
      <View style={styles.vialHeader}>
        <View style={styles.vialInfo}>
          <Text style={styles.vialName}>{vial.peptide_name}</Text>
          <Text style={styles.vialMeta}>
            {vial.remaining_amount_mg.toFixed(1)}mg / {vial.total_amount_mg}mg
            {vial.cost ? ` · $${vial.cost}` : ''}
          </Text>
        </View>
        <View style={styles.vialActions}>
          <TouchableOpacity onPress={onEdit} style={styles.vialBtn}>
            <Ionicons name="pencil" size={14} color={theme.colors.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={onDelete} style={styles.vialBtn}>
            <Ionicons name="trash-outline" size={14} color={theme.colors.error} />
          </TouchableOpacity>
        </View>
      </View>
      
      {/* Progress Bar */}
      <View style={styles.progressContainer}>
        <View style={styles.progressBg}>
          <View style={[styles.progressBar, { width: `${remainingPct}%`, backgroundColor: barColor }]} />
        </View>
        <Text style={[styles.progressText, isLow && { color: theme.colors.error }]}>
          {remainingPct.toFixed(0)}%
        </Text>
      </View>
      
      {vial.concentration_mcg_per_ml && (
        <Text style={styles.vialConcentration}>
          {vial.concentration_mcg_per_ml.toFixed(0)} mcg/mL ({vial.reconstitution_ml}mL BAC)
        </Text>
      )}
      
      {isLow && (
        <View style={styles.lowStockBadge}>
          <Ionicons name="warning" size={12} color={theme.colors.error} />
          <Text style={styles.lowStockText}>Low Stock</Text>
        </View>
      )}
    </View>
  );
}

function StackCard({ stack, onApply, onDelete }: { stack: Stack; onApply: () => void; onDelete: () => void }) {
  const t = useTheme();
  return (
    <View style={styles.stackCard}>
      <View style={styles.stackHeader}>
        <View style={[styles.stackIcon, { backgroundColor: t.colors.accent + '15' }]}>
          <Ionicons name="layers" size={16} color={t.colors.accent} />
        </View>
        <View style={styles.stackInfo}>
          <Text style={styles.stackName}>{stack.name}</Text>
          <Text style={styles.stackMeta}>{stack.peptides.length} peptides · {stack.category || 'General'}</Text>
        </View>
        <TouchableOpacity onPress={onDelete} style={styles.vialBtn}>
          <Ionicons name="trash-outline" size={14} color={theme.colors.error} />
        </TouchableOpacity>
      </View>
      
      <View style={styles.stackPeptides}>
        {stack.peptides.slice(0, 3).map((p, i) => (
          <View key={i} style={styles.stackPeptide}>
            <Text style={styles.stackPeptideName}>{p.peptide_name}</Text>
            <Text style={styles.stackPeptideDose}>{p.dose_mcg}mcg · {p.frequency}</Text>
          </View>
        ))}
        {stack.peptides.length > 3 && (
          <Text style={styles.stackMore}>+{stack.peptides.length - 3} more</Text>
        )}
      </View>
      
      <TouchableOpacity style={[styles.applyBtn, { backgroundColor: t.colors.accent }]} onPress={onApply}>
        <Ionicons name="arrow-forward" size={14} color="#000" />
        <Text style={styles.applyBtnText}>Apply to Protocol</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function InventoryScreen() {
  const t = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'vials' | 'stacks' | 'costs'>('vials');
  const [vials, setVials] = useState<Vial[]>([]);
  const [stacks, setStacks] = useState<Stack[]>([]);
  const [costs, setCosts] = useState<CostSummary | null>(null);
  const [peptides, setPeptides] = useState<Peptide[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modal states
  const [showAddVial, setShowAddVial] = useState(false);
  const [showAddStack, setShowAddStack] = useState(false);
  const [selectedPeptide, setSelectedPeptide] = useState<Peptide | null>(null);
  const [showPeptideSelect, setShowPeptideSelect] = useState(false);
  
  // Form states
  const [vialForm, setVialForm] = useState({
    total_amount_mg: '',
    cost: '',
    reconstitution_ml: '',
    notes: '',
  });
  const [stackForm, setStackForm] = useState({
    name: '',
    description: '',
    category: '',
  });
  const [stackPeptides, setStackPeptides] = useState<Array<{
    peptide_id: string;
    peptide_name: string;
    dose_mcg: string;
    frequency: string;
  }>>([]);

  const loadData = async () => {
    try {
      const [vialsData, stacksData, costsData, peptidesData] = await Promise.all([
        vialsAPI.getAll(),
        stacksAPI.getAll(),
        costsAPI.getSummary(),
        peptidesAPI.getAll(),
      ]);
      setVials(vialsData);
      setStacks(stacksData);
      setCosts(costsData);
      setPeptides(peptidesData);
    } catch (error) {
      console.error('Failed to load inventory data:', error);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleAddVial = async () => {
    if (!selectedPeptide || !vialForm.total_amount_mg) {
      Alert.alert('Error', 'Please select a peptide and enter amount');
      return;
    }
    
    try {
      await vialsAPI.create({
        peptide_id: selectedPeptide.id,
        peptide_name: selectedPeptide.name,
        total_amount_mg: parseFloat(vialForm.total_amount_mg),
        cost: vialForm.cost ? parseFloat(vialForm.cost) : undefined,
        reconstitution_ml: vialForm.reconstitution_ml ? parseFloat(vialForm.reconstitution_ml) : undefined,
        notes: vialForm.notes || undefined,
      });
      setShowAddVial(false);
      setVialForm({ total_amount_mg: '', cost: '', reconstitution_ml: '', notes: '' });
      setSelectedPeptide(null);
      loadData();
      Alert.alert('Success', 'Vial added to inventory');
    } catch (error) {
      Alert.alert('Error', 'Failed to add vial');
    }
  };

  const handleDeleteVial = (vial: Vial) => {
    Alert.alert('Delete Vial', `Remove ${vial.peptide_name} from inventory?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await vialsAPI.delete(vial.id);
            loadData();
          } catch (error) {
            Alert.alert('Error', 'Failed to delete vial');
          }
        },
      },
    ]);
  };

  const handleAddStack = async () => {
    if (!stackForm.name || stackPeptides.length === 0) {
      Alert.alert('Error', 'Please enter a name and add at least one peptide');
      return;
    }
    
    try {
      await stacksAPI.create({
        name: stackForm.name,
        description: stackForm.description || undefined,
        category: stackForm.category || undefined,
        peptides: stackPeptides.map(p => ({
          ...p,
          dose_mcg: parseFloat(p.dose_mcg),
        })),
      });
      setShowAddStack(false);
      setStackForm({ name: '', description: '', category: '' });
      setStackPeptides([]);
      loadData();
      Alert.alert('Success', 'Stack preset saved');
    } catch (error) {
      Alert.alert('Error', 'Failed to create stack');
    }
  };

  const handleApplyStack = async (stack: Stack) => {
    try {
      await stacksAPI.applyToProtocol(stack.id);
      Alert.alert('Success', `Created protocol from "${stack.name}"`);
    } catch (error) {
      Alert.alert('Error', 'Failed to apply stack');
    }
  };

  const handleDeleteStack = (stack: Stack) => {
    Alert.alert('Delete Stack', `Remove "${stack.name}" preset?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await stacksAPI.delete(stack.id);
            loadData();
          } catch (error) {
            Alert.alert('Error', 'Failed to delete stack');
          }
        },
      },
    ]);
  };

  const addPeptideToStack = (peptide: Peptide) => {
    setStackPeptides([...stackPeptides, {
      peptide_id: peptide.id,
      peptide_name: peptide.name,
      dose_mcg: '',
      frequency: 'daily',
    }]);
    setShowPeptideSelect(false);
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: t.colors.background }]} edges={['top']}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={t.colors.accent} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: t.colors.background }]} edges={['top']}>
      {/* Tab Switcher */}
      <View style={styles.tabRow}>
        {(['vials', 'stacks', 'costs'] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && { backgroundColor: t.colors.accent }]}
            onPress={() => setActiveTab(tab)}
          >
            <Ionicons
              name={tab === 'vials' ? 'flask' : tab === 'stacks' ? 'layers' : 'cash'}
              size={16}
              color={activeTab === tab ? '#000' : theme.colors.textSecondary}
            />
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.colors.accent} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* VIALS TAB */}
        {activeTab === 'vials' && (
          <>
            <TouchableOpacity style={styles.addBtn} onPress={() => setShowAddVial(true)}>
              <Ionicons name="add" size={18} color={t.colors.accent} />
              <Text style={[styles.addBtnText, { color: t.colors.accent }]}>Add Vial</Text>
            </TouchableOpacity>

            {vials.length === 0 ? (
              <View style={styles.emptyState}>
                <View style={[styles.emptyIcon, { backgroundColor: t.colors.accent + '10' }]}>
                  <Ionicons name="flask-outline" size={40} color={t.colors.accent} />
                </View>
                <Text style={styles.emptyTitle}>No Vials</Text>
                <Text style={styles.emptySubtitle}>Add your peptide vials to track inventory</Text>
              </View>
            ) : (
              vials.map((vial, index) => (
                <AnimatedCard key={vial.id} delay={index * 50}>
                  <VialCard
                    vial={vial}
                    onEdit={() => {}}
                    onDelete={() => handleDeleteVial(vial)}
                  />
                </AnimatedCard>
              ))
            )}
          </>
        )}

        {/* STACKS TAB */}
        {activeTab === 'stacks' && (
          <>
            <TouchableOpacity style={styles.addBtn} onPress={() => setShowAddStack(true)}>
              <Ionicons name="add" size={18} color={t.colors.accent} />
              <Text style={[styles.addBtnText, { color: t.colors.accent }]}>Create Stack</Text>
            </TouchableOpacity>

            {stacks.length === 0 ? (
              <View style={styles.emptyState}>
                <View style={[styles.emptyIcon, { backgroundColor: t.colors.accent + '10' }]}>
                  <Ionicons name="layers-outline" size={40} color={t.colors.accent} />
                </View>
                <Text style={styles.emptyTitle}>No Stacks</Text>
                <Text style={styles.emptySubtitle}>Save peptide combinations for quick protocol creation</Text>
              </View>
            ) : (
              stacks.map((stack, index) => (
                <AnimatedCard key={stack.id} delay={index * 50}>
                  <StackCard
                    stack={stack}
                    onApply={() => handleApplyStack(stack)}
                    onDelete={() => handleDeleteStack(stack)}
                  />
                </AnimatedCard>
              ))
            )}
          </>
        )}

        {/* COSTS TAB */}
        {activeTab === 'costs' && costs && (
          <>
            <View style={styles.costStats}>
              <StatCard icon="cash" iconColor={theme.colors.success} value={costs.total_spent.toFixed(0)} label="Total Spent" prefix="$" />
              <StatCard icon="calendar" iconColor={t.colors.accent} value={costs.monthly_average.toFixed(0)} label="Monthly Avg" prefix="$" />
              <StatCard icon="flask" iconColor={theme.colors.warning} value={costs.cost_per_dose_average.toFixed(2)} label="Per Dose" prefix="$" />
            </View>

            {Object.keys(costs.by_peptide).length > 0 ? (
              <View style={styles.costBreakdown}>
                <Text style={styles.sectionTitle}>SPEND BY PEPTIDE</Text>
                {Object.entries(costs.by_peptide)
                  .sort((a, b) => b[1] - a[1])
                  .map(([name, amount], index) => (
                    <View key={name} style={styles.costRow}>
                      <Text style={styles.costName}>{name}</Text>
                      <Text style={styles.costAmount}>${amount.toFixed(2)}</Text>
                    </View>
                  ))
                }
              </View>
            ) : (
              <View style={styles.emptyState}>
                <View style={[styles.emptyIcon, { backgroundColor: theme.colors.success + '10' }]}>
                  <Ionicons name="analytics-outline" size={40} color={theme.colors.success} />
                </View>
                <Text style={styles.emptyTitle}>No Cost Data</Text>
                <Text style={styles.emptySubtitle}>Add vials with costs to see spending analytics</Text>
              </View>
            )}
          </>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Add Vial Modal */}
      <Modal visible={showAddVial} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Vial</Text>
              <TouchableOpacity onPress={() => setShowAddVial(false)}>
                <Ionicons name="close" size={24} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.selectBtn} onPress={() => setShowPeptideSelect(true)}>
              <Text style={selectedPeptide ? styles.selectBtnTextSelected : styles.selectBtnText}>
                {selectedPeptide?.name || 'Select Peptide'}
              </Text>
              <Ionicons name="chevron-down" size={18} color={theme.colors.textSecondary} />
            </TouchableOpacity>

            <View style={styles.inputRow}>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={styles.inputLabel}>Amount (mg)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. 5"
                  placeholderTextColor={theme.colors.textMuted}
                  keyboardType="decimal-pad"
                  value={vialForm.total_amount_mg}
                  onChangeText={(v) => setVialForm({ ...vialForm, total_amount_mg: v })}
                />
              </View>
              <View style={[styles.inputGroup, { flex: 1 }]}>
                <Text style={styles.inputLabel}>Cost ($)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Optional"
                  placeholderTextColor={theme.colors.textMuted}
                  keyboardType="decimal-pad"
                  value={vialForm.cost}
                  onChangeText={(v) => setVialForm({ ...vialForm, cost: v })}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Reconstitution (mL BAC water)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 2"
                placeholderTextColor={theme.colors.textMuted}
                keyboardType="decimal-pad"
                value={vialForm.reconstitution_ml}
                onChangeText={(v) => setVialForm({ ...vialForm, reconstitution_ml: v })}
              />
            </View>

            <TouchableOpacity style={[styles.saveBtn, { backgroundColor: t.colors.accent }]} onPress={handleAddVial}>
              <Text style={styles.saveBtnText}>Add to Inventory</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Peptide Select Modal */}
      <Modal visible={showPeptideSelect} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '70%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Peptide</Text>
              <TouchableOpacity onPress={() => setShowPeptideSelect(false)}>
                <Ionicons name="close" size={24} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView>
              {peptides.filter(p => p.category !== 'Oil-Based Injectable').map((peptide) => (
                <TouchableOpacity
                  key={peptide.id}
                  style={styles.peptideOption}
                  onPress={() => {
                    setSelectedPeptide(peptide);
                    setShowPeptideSelect(false);
                  }}
                >
                  <Text style={styles.peptideOptionName}>{peptide.name}</Text>
                  <Text style={styles.peptideOptionCategory}>{peptide.category}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Add Stack Modal */}
      <Modal visible={showAddStack} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '85%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create Stack</Text>
              <TouchableOpacity onPress={() => { setShowAddStack(false); setStackPeptides([]); }}>
                <Ionicons name="close" size={24} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Stack Name</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Healing Stack"
                  placeholderTextColor={theme.colors.textMuted}
                  value={stackForm.name}
                  onChangeText={(v) => setStackForm({ ...stackForm, name: v })}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Category</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Healing, Growth, Metabolic"
                  placeholderTextColor={theme.colors.textMuted}
                  value={stackForm.category}
                  onChangeText={(v) => setStackForm({ ...stackForm, category: v })}
                />
              </View>

              <Text style={[styles.inputLabel, { marginTop: 16 }]}>Peptides in Stack</Text>
              
              {stackPeptides.map((sp, index) => (
                <View key={index} style={styles.stackPeptideInput}>
                  <View style={styles.stackPeptideHeader}>
                    <Text style={styles.stackPeptideInputName}>{sp.peptide_name}</Text>
                    <TouchableOpacity onPress={() => setStackPeptides(stackPeptides.filter((_, i) => i !== index))}>
                      <Ionicons name="close-circle" size={20} color={theme.colors.error} />
                    </TouchableOpacity>
                  </View>
                  <View style={styles.inputRow}>
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      placeholder="Dose (mcg)"
                      placeholderTextColor={theme.colors.textMuted}
                      keyboardType="decimal-pad"
                      value={sp.dose_mcg}
                      onChangeText={(v) => {
                        const updated = [...stackPeptides];
                        updated[index].dose_mcg = v;
                        setStackPeptides(updated);
                      }}
                    />
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      placeholder="Frequency"
                      placeholderTextColor={theme.colors.textMuted}
                      value={sp.frequency}
                      onChangeText={(v) => {
                        const updated = [...stackPeptides];
                        updated[index].frequency = v;
                        setStackPeptides(updated);
                      }}
                    />
                  </View>
                </View>
              ))}

              <TouchableOpacity style={styles.addPeptideBtn} onPress={() => setShowPeptideSelect(true)}>
                <Ionicons name="add" size={16} color={t.colors.accent} />
                <Text style={[styles.addPeptideBtnText, { color: t.colors.accent }]}>Add Peptide</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.saveBtn, { backgroundColor: t.colors.accent, marginTop: 20 }]} 
                onPress={handleAddStack}
              >
                <Text style={styles.saveBtnText}>Save Stack</Text>
              </TouchableOpacity>
            </ScrollView>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },

  // Tabs
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 14,
  },
  tabText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#000',
  },

  // Add Button
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 14,
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderStyle: 'dashed',
    marginBottom: 16,
    borderRadius: 14,
  },
  addBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },

  // Vial Card
  vialCard: {
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    padding: 16,
    marginBottom: 12,
    borderRadius: 14,
  },
  vialHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  vialInfo: {
    flex: 1,
  },
  vialName: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  vialMeta: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    marginTop: 4,
  },
  vialActions: {
    flexDirection: 'row',
    gap: 8,
  },
  vialBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.glassMedium,
    borderRadius: 14,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  progressBg: {
    flex: 1,
    height: 8,
    backgroundColor: theme.colors.glassMedium,
    borderRadius: 14,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 14,
  },
  progressText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    width: 36,
    textAlign: 'right',
  },
  vialConcentration: {
    color: theme.colors.textMuted,
    fontSize: 11,
    marginTop: 8,
  },
  lowStockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: theme.colors.error + '15',
    alignSelf: 'flex-start',
    borderRadius: 14,
  },
  lowStockText: {
    color: theme.colors.error,
    fontSize: 11,
    fontWeight: '600',
  },

  // Stack Card
  stackCard: {
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    padding: 16,
    marginBottom: 12,
    borderRadius: 14,
  },
  stackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  stackIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  stackInfo: {
    flex: 1,
  },
  stackName: {
    color: theme.colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  stackMeta: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  stackPeptides: {
    gap: 8,
    marginBottom: 12,
  },
  stackPeptide: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: theme.colors.glassMedium,
    borderRadius: 14,
  },
  stackPeptideName: {
    color: theme.colors.text,
    fontSize: 13,
    fontWeight: '500',
  },
  stackPeptideDose: {
    color: theme.colors.textSecondary,
    fontSize: 11,
  },
  stackMore: {
    color: theme.colors.textMuted,
    fontSize: 11,
    textAlign: 'center',
    marginTop: 4,
  },
  applyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 14,
  },
  applyBtnText: {
    color: '#000',
    fontSize: 13,
    fontWeight: '700',
  },

  // Cost Stats
  costStats: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    padding: 14,
    alignItems: 'center',
    borderRadius: 14,
  },
  statIconBox: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    borderRadius: 14,
  },
  statValue: {
    color: theme.colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  statLabel: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    marginTop: 4,
  },
  costBreakdown: {
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    padding: 16,
    borderRadius: 14,
  },
  sectionTitle: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  costRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  costName: {
    color: theme.colors.text,
    fontSize: 14,
  },
  costAmount: {
    color: theme.colors.success,
    fontSize: 14,
    fontWeight: '600',
  },

  // Empty State
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    borderRadius: 14,
  },
  emptyTitle: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  emptySubtitle: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    marginTop: 6,
    textAlign: 'center',
    paddingHorizontal: 32,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#0A0A0D',
    borderTopWidth: 1,
    borderTopColor: theme.colors.glassBorder,
    padding: 20,
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  selectBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    padding: 14,
    marginBottom: 16,
    borderRadius: 14,
  },
  selectBtnText: {
    color: theme.colors.textMuted,
    fontSize: 14,
  },
  selectBtnTextSelected: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: '500',
  },
  inputRow: {
    flexDirection: 'row',
    gap: 12,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    padding: 14,
    color: theme.colors.text,
    fontSize: 14,
    borderRadius: 14,
  },
  saveBtn: {
    paddingVertical: 16,
    alignItems: 'center',
    borderRadius: 14,
  },
  saveBtnText: {
    color: '#000',
    fontSize: 15,
    fontWeight: '700',
  },
  peptideOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  peptideOptionName: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: '500',
  },
  peptideOptionCategory: {
    color: theme.colors.textSecondary,
    fontSize: 12,
  },
  stackPeptideInput: {
    backgroundColor: theme.colors.glassMedium,
    padding: 12,
    marginBottom: 10,
    borderRadius: 14,
  },
  stackPeptideHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  stackPeptideInputName: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: '500',
  },
  addPeptideBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderStyle: 'dashed',
    borderRadius: 14,
  },
  addPeptideBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
