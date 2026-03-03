import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../src/utils/theme';

interface ExpandableSection {
  id: string;
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  content: React.ReactNode;
}

export default function ResourcesScreen() {
  const router = useRouter();
  const [expandedSections, setExpandedSections] = useState<string[]>(['legitimate']);

  const toggleSection = (id: string) => {
    setExpandedSections(prev =>
      prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]
    );
  };

  const sections: ExpandableSection[] = [
    {
      id: 'legitimate',
      title: 'Finding Legitimate Suppliers',
      icon: 'shield-checkmark' as any,
      iconColor: theme.colors.success,
      content: (
        <View style={styles.contentContainer}>
          <Text style={styles.paragraph}>
            When sourcing peptides, quality and legitimacy are paramount for both safety and efficacy. Here&apos;s what to look for:
          </Text>
          
          <Text style={styles.subheading}>✓ Third-Party Testing (COA)</Text>
          <Text style={styles.paragraph}>
            Reputable suppliers provide Certificates of Analysis (COA) from independent laboratories. These should show:
          </Text>
          <View style={styles.bulletList}>
            <Text style={styles.bulletItem}>• Purity levels (should be 98%+ for most peptides)</Text>
            <Text style={styles.bulletItem}>• HPLC (High-Performance Liquid Chromatography) results</Text>
            <Text style={styles.bulletItem}>• Mass spectrometry verification</Text>
            <Text style={styles.bulletItem}>• Batch numbers matching your product</Text>
          </View>

          <Text style={styles.subheading}>✓ Proper Manufacturing Standards</Text>
          <View style={styles.bulletList}>
            <Text style={styles.bulletItem}>• GMP (Good Manufacturing Practice) certification</Text>
            <Text style={styles.bulletItem}>• FDA-registered facilities (for US suppliers)</Text>
            <Text style={styles.bulletItem}>• Clean room manufacturing environments</Text>
            <Text style={styles.bulletItem}>• Proper cold chain shipping</Text>
          </View>

          <Text style={styles.subheading}>✓ Transparent Business Practices</Text>
          <View style={styles.bulletList}>
            <Text style={styles.bulletItem}>• Clear contact information and customer service</Text>
            <Text style={styles.bulletItem}>• Physical business address (verifiable)</Text>
            <Text style={styles.bulletItem}>• Responsive to inquiries about sourcing</Text>
            <Text style={styles.bulletItem}>• Established reputation in the community</Text>
          </View>
        </View>
      ),
    },
    {
      id: 'redflags',
      title: 'Red Flags & Counterfeits',
      icon: 'warning',
      iconColor: theme.colors.error,
      content: (
        <View style={styles.contentContainer}>
          <Text style={styles.paragraph}>
            Counterfeit peptides are a serious concern. They may be ineffective, contaminated, or dangerous. Watch for these warning signs:
          </Text>

          <Text style={styles.subheading}>⚠️ Product Red Flags</Text>
          <View style={styles.bulletList}>
            <Text style={styles.bulletItem}>• No COA provided or COA looks altered/fake</Text>
            <Text style={styles.bulletItem}>• Prices significantly below market rate</Text>
            <Text style={styles.bulletItem}>• Unusual powder color or texture</Text>
            <Text style={styles.bulletItem}>• Peptide doesn&apos;t dissolve properly in BAC water</Text>
            <Text style={styles.bulletItem}>• No batch/lot numbers on vials</Text>
            <Text style={styles.bulletItem}>• Broken or missing seals on vials</Text>
          </View>

          <Text style={styles.subheading}>⚠️ Supplier Red Flags</Text>
          <View style={styles.bulletList}>
            <Text style={styles.bulletItem}>• No verifiable business information</Text>
            <Text style={styles.bulletItem}>• Only accepts untraceable payment methods</Text>
            <Text style={styles.bulletItem}>• No customer service or support</Text>
            <Text style={styles.bulletItem}>• Aggressive marketing with unrealistic claims</Text>
            <Text style={styles.bulletItem}>• No return policy or quality guarantee</Text>
            <Text style={styles.bulletItem}>• Ships without cold packs when required</Text>
          </View>

          <Text style={styles.subheading}>⚠️ Health Warning Signs</Text>
          <View style={styles.bulletList}>
            <Text style={styles.bulletItem}>• Unusual injection site reactions</Text>
            <Text style={styles.bulletItem}>• No expected effects after proper dosing</Text>
            <Text style={styles.bulletItem}>• Unexpected side effects not typical for the peptide</Text>
            <Text style={styles.bulletItem}>• Signs of infection or contamination</Text>
          </View>

          <View style={styles.warningBox}>
            <Ionicons name="alert-circle" size={20} color={theme.colors.error} />
            <Text style={styles.warningText}>
              If you suspect you&apos;ve received a counterfeit product, discontinue use immediately and consult a healthcare provider.
            </Text>
          </View>
        </View>
      ),
    },
    {
      id: 'storage',
      title: 'Proper Storage & Handling',
      icon: 'snow',
      iconColor: theme.colors.accent,
      content: (
        <View style={styles.contentContainer}>
          <Text style={styles.paragraph}>
            Proper storage is critical for maintaining peptide potency and safety.
          </Text>

          <Text style={styles.subheading}>Before Reconstitution</Text>
          <View style={styles.bulletList}>
            <Text style={styles.bulletItem}>• Store lyophilized (powder) peptides in freezer (-20°C)</Text>
            <Text style={styles.bulletItem}>• Keep away from light and moisture</Text>
            <Text style={styles.bulletItem}>• Most unreconstituted peptides stable for 2+ years frozen</Text>
            <Text style={styles.bulletItem}>• Refrigerator storage (2-8°C) acceptable for shorter periods</Text>
          </View>

          <Text style={styles.subheading}>After Reconstitution</Text>
          <View style={styles.bulletList}>
            <Text style={styles.bulletItem}>• Always refrigerate (2-8°C) - never freeze</Text>
            <Text style={styles.bulletItem}>• Use bacteriostatic water (BAC) for multi-use</Text>
            <Text style={styles.bulletItem}>• Most reconstituted peptides last 4-6 weeks refrigerated</Text>
            <Text style={styles.bulletItem}>• Keep vials upright to protect the stopper</Text>
            <Text style={styles.bulletItem}>• Use alcohol swab on stopper before each draw</Text>
          </View>

          <Text style={styles.subheading}>Handling Best Practices</Text>
          <View style={styles.bulletList}>
            <Text style={styles.bulletItem}>• Wash hands before handling</Text>
            <Text style={styles.bulletItem}>• Use sterile syringes for each injection</Text>
            <Text style={styles.bulletItem}>• Add BAC water slowly down the vial wall</Text>
            <Text style={styles.bulletItem}>• Gently swirl - never shake vigorously</Text>
            <Text style={styles.bulletItem}>• Allow to dissolve completely before use</Text>
          </View>
        </View>
      ),
    },
    {
      id: 'legal',
      title: 'Legal Considerations',
      icon: 'document-text',
      iconColor: theme.colors.warning,
      content: (
        <View style={styles.contentContainer}>
          <Text style={styles.paragraph}>
            Peptide regulations vary significantly by country and specific compound. Understanding the legal landscape is important.
          </Text>

          <Text style={styles.subheading}>Prescription Peptides</Text>
          <Text style={styles.paragraph}>
            Some peptides are FDA-approved medications requiring a prescription:
          </Text>
          <View style={styles.bulletList}>
            <Text style={styles.bulletItem}>• Semaglutide (Ozempic, Wegovy)</Text>
            <Text style={styles.bulletItem}>• Tirzepatide (Mounjaro, Zepbound)</Text>
            <Text style={styles.bulletItem}>• Tesamorelin (Egrifta)</Text>
          </View>
          <Text style={styles.paragraph}>
            These should only be obtained through licensed healthcare providers and pharmacies.
          </Text>

          <Text style={styles.subheading}>Research Peptides</Text>
          <Text style={styles.paragraph}>
            Many peptides are sold legally as &quot;research chemicals&quot; not for human consumption:
          </Text>
          <View style={styles.bulletList}>
            <Text style={styles.bulletItem}>• BPC-157, TB-500, and most healing peptides</Text>
            <Text style={styles.bulletItem}>• GHRPs and GHRHs (Ipamorelin, CJC-1295)</Text>
            <Text style={styles.bulletItem}>• Cosmetic peptides (GHK-Cu)</Text>
          </View>

          <Text style={styles.subheading}>Compounding Pharmacies</Text>
          <Text style={styles.paragraph}>
            Licensed compounding pharmacies can legally prepare peptides with a valid prescription. This is often the safest legal route for quality-assured peptides.
          </Text>

          <View style={styles.infoBox}>
            <Ionicons name="information-circle" size={20} color={theme.colors.accent} />
            <Text style={styles.infoText}>
              Laws change frequently. Always verify current regulations in your jurisdiction before purchasing any peptide.
            </Text>
          </View>
        </View>
      ),
    },
    {
      id: 'telehealth',
      title: 'Getting Peptides Legally',
      icon: 'medical',
      iconColor: theme.colors.success,
      content: (
        <View style={styles.contentContainer}>
          <Text style={styles.paragraph}>
            The safest and most reliable way to obtain peptides is through proper medical channels.
          </Text>

          <Text style={styles.subheading}>Telehealth Options</Text>
          <Text style={styles.paragraph}>
            Many telehealth platforms now offer peptide consultations and prescriptions:
          </Text>
          <View style={styles.bulletList}>
            <Text style={styles.bulletItem}>• Consult with licensed physicians online</Text>
            <Text style={styles.bulletItem}>• Get proper lab work and health screening</Text>
            <Text style={styles.bulletItem}>• Receive prescriptions for appropriate peptides</Text>
            <Text style={styles.bulletItem}>• Medications shipped from licensed pharmacies</Text>
          </View>

          <Text style={styles.subheading}>Benefits of Medical Supervision</Text>
          <View style={styles.bulletList}>
            <Text style={styles.bulletItem}>• Proper dosing based on your health profile</Text>
            <Text style={styles.bulletItem}>• Monitoring for side effects</Text>
            <Text style={styles.bulletItem}>• Drug interaction screening</Text>
            <Text style={styles.bulletItem}>• Quality-assured medications</Text>
            <Text style={styles.bulletItem}>• Legal protection</Text>
          </View>

          <Text style={styles.subheading}>Questions for Your Provider</Text>
          <View style={styles.bulletList}>
            <Text style={styles.bulletItem}>• What peptides are appropriate for my goals?</Text>
            <Text style={styles.bulletItem}>• What lab work should I get before starting?</Text>
            <Text style={styles.bulletItem}>• How should I monitor my progress?</Text>
            <Text style={styles.bulletItem}>• What side effects should I watch for?</Text>
            <Text style={styles.bulletItem}>• How long should I use this peptide?</Text>
          </View>
        </View>
      ),
    },
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Peptide Safety Guide</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.introCard}>
          <Ionicons name="school" size={32} color={theme.colors.accent} />
          <Text style={styles.introTitle}>Education & Safety</Text>
          <Text style={styles.introText}>
            This guide provides information about peptide safety, sourcing, and best practices. 
            Always consult with a healthcare provider before using any peptide.
          </Text>
        </View>

        {sections.map((section) => (
          <View key={section.id} style={styles.sectionCard}>
            <TouchableOpacity
              style={styles.sectionHeader}
              onPress={() => toggleSection(section.id)}
            >
              <View style={styles.sectionTitleContainer}>
                <View style={[styles.iconContainer, { backgroundColor: section.iconColor + '20' }]}>
                  <Ionicons name={section.icon} size={20} color={section.iconColor} />
                </View>
                <Text style={styles.sectionTitle}>{section.title}</Text>
              </View>
              <Ionicons
                name={expandedSections.includes(section.id) ? 'chevron-up' : 'chevron-down'}
                size={20}
                color={theme.colors.textSecondary}
              />
            </TouchableOpacity>
            
            {expandedSections.includes(section.id) && (
              <View style={styles.sectionContent}>
                {section.content}
              </View>
            )}
          </View>
        ))}

        <View style={styles.disclaimer}>
          <Ionicons name="information-circle" size={16} color={theme.colors.textMuted} />
          <Text style={styles.disclaimerText}>
            This information is for educational purposes only and does not constitute medical advice. 
            Always consult with a qualified healthcare provider before starting any peptide regimen.
          </Text>
        </View>
      </ScrollView>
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
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: theme.spacing.md,
  },
  introCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing.lg,
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
  },
  introTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.xl,
    fontWeight: 'bold',
    marginTop: theme.spacing.sm,
  },
  introText: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    textAlign: 'center',
    marginTop: theme.spacing.sm,
    lineHeight: 22,
  },
  sectionCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.borderRadius.lg,
    marginBottom: theme.spacing.md,
    overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.md,
  },
  sectionTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: theme.spacing.md,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
    flex: 1,
  },
  sectionContent: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  contentContainer: {
    padding: theme.spacing.md,
  },
  paragraph: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.md,
    lineHeight: 22,
    marginBottom: theme.spacing.md,
  },
  subheading: {
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.xs,
  },
  bulletList: {
    marginBottom: theme.spacing.md,
  },
  bulletItem: {
    color: theme.colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 22,
    paddingLeft: theme.spacing.sm,
  },
  warningBox: {
    flexDirection: 'row',
    backgroundColor: theme.colors.error + '15',
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginTop: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  warningText: {
    flex: 1,
    color: theme.colors.error,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: theme.colors.accent + '15',
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing.md,
    marginTop: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  infoText: {
    flex: 1,
    color: theme.colors.accent,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
  },
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  disclaimerText: {
    flex: 1,
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    lineHeight: 18,
  },
});
