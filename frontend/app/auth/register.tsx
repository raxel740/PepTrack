import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
  ScrollView,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, Link } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../src/utils/theme';
import { useAuthStore } from '../../src/store/authStore';

const LOGO_URL = 'https://customer-assets.emergentagent.com/job_5383b000-ec7f-413b-8926-a526d4a07be7/artifacts/4dxmw59n_PepTrackLogo3.png';

export default function RegisterScreen() {
  const router = useRouter();
  const { register } = useAuthStore();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  
  const handleRegister = async () => {
    if (!displayName.trim()) {
      Alert.alert('Error', 'Please enter your name');
      return;
    }
    if (!email.trim()) {
      Alert.alert('Error', 'Please enter your email');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }
    
    setLoading(true);
    try {
      await register(email.trim(), password, displayName.trim());
      router.replace('/onboarding');
    } catch (error: any) {
      const message = error.response?.data?.detail || 'Registration failed';
      Alert.alert('Error', message);
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView 
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <Image 
              source={{ uri: LOGO_URL }} 
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>Join the PepTrack community</Text>
          </View>
          
          {/* Form */}
          <View style={styles.form}>
            {/* Display Name */}
            <View style={styles.inputWrapper}>
              <View style={styles.inputIconBox}>
                <Ionicons name="person-outline" size={18} color={theme.colors.textSecondary} />
              </View>
              <TextInput
                style={styles.input}
                placeholder="Display Name"
                placeholderTextColor={theme.colors.textMuted}
                value={displayName}
                onChangeText={setDisplayName}
                autoComplete="name"
              />
            </View>
            
            {/* Email */}
            <View style={styles.inputWrapper}>
              <View style={styles.inputIconBox}>
                <Ionicons name="mail-outline" size={18} color={theme.colors.textSecondary} />
              </View>
              <TextInput
                style={styles.input}
                placeholder="Email"
                placeholderTextColor={theme.colors.textMuted}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
              />
            </View>
            
            {/* Password */}
            <View style={styles.inputWrapper}>
              <View style={styles.inputIconBox}>
                <Ionicons name="lock-closed-outline" size={18} color={theme.colors.textSecondary} />
              </View>
              <TextInput
                style={styles.input}
                placeholder="Password"
                placeholderTextColor={theme.colors.textMuted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color={theme.colors.textSecondary}
                />
              </TouchableOpacity>
            </View>
            
            {/* Confirm Password */}
            <View style={styles.inputWrapper}>
              <View style={styles.inputIconBox}>
                <Ionicons name="lock-closed-outline" size={18} color={theme.colors.textSecondary} />
              </View>
              <TextInput
                style={styles.input}
                placeholder="Confirm Password"
                placeholderTextColor={theme.colors.textMuted}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showPassword}
              />
            </View>
            
            {/* Password Requirements */}
            <View style={styles.requirements}>
              <View style={styles.reqItem}>
                <View style={[styles.reqDot, password.length >= 6 && styles.reqDotActive]} />
                <Text style={[styles.reqText, password.length >= 6 && styles.reqTextActive]}>
                  At least 6 characters
                </Text>
              </View>
              <View style={styles.reqItem}>
                <View style={[styles.reqDot, password === confirmPassword && password.length > 0 && styles.reqDotActive]} />
                <Text style={[styles.reqText, password === confirmPassword && password.length > 0 && styles.reqTextActive]}>
                  Passwords match
                </Text>
              </View>
            </View>
            
            {/* Register Button */}
            <TouchableOpacity
              style={[styles.primaryBtn, loading && styles.btnDisabled]}
              onPress={handleRegister}
              disabled={loading}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator color="#000" />
              ) : (
                <Text style={styles.primaryBtnText}>Create Account</Text>
              )}
            </TouchableOpacity>
            
            {/* Login Link */}
            <View style={styles.linkRow}>
              <Text style={styles.linkText}>Already have an account? </Text>
              <Link href="/auth/login" asChild>
                <TouchableOpacity>
                  <Text style={styles.linkAccent}>Login</Text>
                </TouchableOpacity>
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    padding: 24,
    justifyContent: 'center',
  },
  
  // Header
  header: {
    alignItems: 'center',
    marginBottom: 36,
  },
  logoBox: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 0,
    marginBottom: 16,
  },
  title: {
    color: theme.colors.text,
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    marginTop: 6,
  },
  
  // Form
  form: {
    gap: 12,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
    borderRadius: 0,
  },
  inputIconBox: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    paddingRight: 14,
    color: theme.colors.text,
    fontSize: 15,
  },
  eyeBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  // Requirements
  requirements: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    paddingVertical: 12,
    paddingHorizontal: 8,
    backgroundColor: theme.colors.glass,
    borderWidth: 1,
    borderColor: theme.colors.glassBorder,
  },
  reqItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reqDot: {
    width: 8,
    height: 8,
    backgroundColor: theme.colors.textMuted,
    borderRadius: 0,
  },
  reqDotActive: {
    backgroundColor: theme.colors.success,
  },
  reqText: {
    color: theme.colors.textMuted,
    fontSize: 12,
  },
  reqTextActive: {
    color: theme.colors.success,
  },
  
  // Primary Button
  primaryBtn: {
    backgroundColor: theme.colors.accent,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 12,
    borderRadius: 0,
  },
  primaryBtnText: {
    color: '#000',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  
  // Link Row
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 24,
  },
  linkText: {
    color: theme.colors.textSecondary,
    fontSize: 14,
  },
  linkAccent: {
    color: theme.colors.accent,
    fontSize: 14,
    fontWeight: '600',
  },
});
