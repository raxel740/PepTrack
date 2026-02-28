import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme, useTheme } from '../utils/theme';

interface PasscodePadProps {
  mode: 'unlock' | 'setup' | 'confirm' | 'verify';
  onComplete: (pin: string) => void;
  onCancel?: () => void;
  error?: string;
}

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'delete'];

export function PasscodePad({ mode, onComplete, onCancel, error }: PasscodePadProps) {
  const t = useTheme();
  const [pin, setPin] = useState('');
  const [shakeAnim] = useState(new Animated.Value(0));

  const titles: Record<string, string> = {
    unlock: 'Enter Passcode',
    setup: 'Set New Passcode',
    confirm: 'Confirm Passcode',
    verify: 'Enter Current Passcode',
  };

  const shake = useCallback(() => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 15, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -15, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  }, [shakeAnim]);

  React.useEffect(() => {
    if (error) {
      shake();
      setPin('');
    }
  }, [error]);

  const handlePress = (digit: string) => {
    if (digit === 'delete') {
      setPin(prev => prev.slice(0, -1));
      return;
    }
    if (digit === '' || pin.length >= 4) return;

    const newPin = pin + digit;
    setPin(newPin);

    if (newPin.length === 4) {
      setTimeout(() => {
        onComplete(newPin);
        setPin('');
      }, 150);
    }
  };

  return (
    <View style={styles.container} data-testid="passcode-pad">
      {/* Lock icon */}
      <View style={[styles.lockIcon, { backgroundColor: t.colors.accent + '15' }]}>
        <Ionicons name="lock-closed" size={28} color={t.colors.accent} />
      </View>

      <Text style={styles.title}>{titles[mode]}</Text>

      {/* Dots */}
      <Animated.View style={[styles.dotsRow, { transform: [{ translateX: shakeAnim }] }]}>
        {[0, 1, 2, 3].map(i => (
          <View
            key={i}
            style={[
              styles.dot,
              i < pin.length && { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
            ]}
            data-testid={`passcode-dot-${i}`}
          />
        ))}
      </Animated.View>

      {error && <Text style={styles.errorText}>{error}</Text>}

      {/* Number pad */}
      <View style={styles.pad}>
        {DIGITS.map((digit, idx) => (
          <TouchableOpacity
            key={idx}
            style={[
              styles.key,
              digit === '' && styles.keyEmpty,
            ]}
            onPress={() => handlePress(digit)}
            activeOpacity={digit === '' ? 1 : 0.5}
            disabled={digit === ''}
            data-testid={digit === 'delete' ? 'passcode-delete' : `passcode-key-${digit}`}
          >
            {digit === 'delete' ? (
              <Ionicons name="backspace-outline" size={24} color={theme.colors.text} />
            ) : digit !== '' ? (
              <Text style={styles.keyText}>{digit}</Text>
            ) : null}
          </TouchableOpacity>
        ))}
      </View>

      {onCancel && (
        <TouchableOpacity onPress={onCancel} style={styles.cancelBtn} data-testid="passcode-cancel">
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  lockIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    color: theme.colors.text,
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 28,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 12,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: theme.colors.border,
    backgroundColor: 'transparent',
  },
  errorText: {
    color: theme.colors.error,
    fontSize: 13,
    marginTop: 4,
    marginBottom: 8,
  },
  pad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: 260,
    marginTop: 24,
  },
  key: {
    width: 260 / 3,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyEmpty: {
    opacity: 0,
  },
  keyText: {
    color: theme.colors.text,
    fontSize: 28,
    fontWeight: '300',
  },
  cancelBtn: {
    marginTop: 20,
    paddingVertical: 10,
    paddingHorizontal: 24,
  },
  cancelText: {
    color: theme.colors.textSecondary,
    fontSize: 15,
  },
});
