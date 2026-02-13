import React, { useRef } from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  Animated,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../utils/theme';

interface AnimatedButtonProps {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  icon?: keyof typeof Ionicons.glyphMap;
  iconPosition?: 'left' | 'right';
  style?: ViewStyle;
  textStyle?: TextStyle;
  testID?: string;
  accentColor?: string;
}

export const AnimatedButton: React.FC<AnimatedButtonProps> = ({
  title,
  onPress,
  disabled = false,
  loading = false,
  variant = 'primary',
  size = 'md',
  icon,
  iconPosition = 'left',
  style,
  textStyle,
  testID,
  accentColor,
}) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const accent = accentColor || theme.colors.accent;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.96,
      useNativeDriver: true,
      friction: 5,
      tension: 300,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      friction: 5,
      tension: 300,
    }).start();
  };

  const getButtonStyle = (): ViewStyle => {
    const base: ViewStyle = {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.borderRadius.md,
      gap: theme.spacing.sm,
    };

    // Size styles
    const sizeStyles: Record<string, ViewStyle> = {
      sm: { paddingVertical: theme.spacing.xs, paddingHorizontal: theme.spacing.md },
      md: { paddingVertical: theme.spacing.sm, paddingHorizontal: theme.spacing.lg },
      lg: { paddingVertical: theme.spacing.md, paddingHorizontal: theme.spacing.xl },
    };

    // Variant styles
    const variantStyles: Record<string, ViewStyle> = {
      primary: { backgroundColor: accent },
      secondary: { backgroundColor: theme.colors.card },
      outline: { backgroundColor: 'transparent', borderWidth: 1, borderColor: accent },
      ghost: { backgroundColor: 'transparent' },
    };

    return { ...base, ...sizeStyles[size], ...variantStyles[variant] };
  };

  const getTextStyle = (): TextStyle => {
    const sizeStyles: Record<string, TextStyle> = {
      sm: { fontSize: theme.fontSize.sm },
      md: { fontSize: theme.fontSize.md },
      lg: { fontSize: theme.fontSize.lg },
    };

    const variantStyles: Record<string, TextStyle> = {
      primary: { color: theme.colors.background, fontWeight: '600' },
      secondary: { color: theme.colors.text, fontWeight: '600' },
      outline: { color: accent, fontWeight: '600' },
      ghost: { color: accent, fontWeight: '500' },
    };

    return { ...sizeStyles[size], ...variantStyles[variant] };
  };

  const iconSize = size === 'sm' ? 16 : size === 'md' ? 18 : 20;
  const iconColor = variant === 'primary' ? theme.colors.background : accent;

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled || loading}
        style={[
          getButtonStyle(),
          disabled && styles.disabled,
          style,
        ]}
        activeOpacity={1}
        testID={testID}
      >
        {loading ? (
          <ActivityIndicator
            size="small"
            color={variant === 'primary' ? theme.colors.background : accent}
          />
        ) : (
          <>
            {icon && iconPosition === 'left' && (
              <Ionicons name={icon} size={iconSize} color={iconColor} />
            )}
            <Text style={[getTextStyle(), textStyle]}>{title}</Text>
            {icon && iconPosition === 'right' && (
              <Ionicons name={icon} size={iconSize} color={iconColor} />
            )}
          </>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  disabled: {
    opacity: 0.5,
  },
});
