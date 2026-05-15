import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { Colors, Rounding, Spacing } from '../constants/theme';

interface SoftCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  variant?: 'elevated' | 'flat' | 'outline';
}

export const SoftCard: React.FC<SoftCardProps> = ({ children, style, variant = 'elevated' }) => {
  return (
    <View style={[
      styles.card, 
      variant === 'elevated' && styles.elevated,
      variant === 'outline' && styles.outline,
      variant === 'flat' && styles.flat,
      style
    ]}>
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Rounding.xl,
    padding: Spacing.md,
    overflow: 'hidden',
  },
  elevated: {
    shadowColor: 'rgba(0, 0, 0, 0.05)',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 1,
    shadowRadius: 20,
    elevation: 5,
  },
  flat: {
    backgroundColor: Colors.surfaceVariant,
  },
  outline: {
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.05)',
  },
});
