import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, Rounding } from '../constants/theme';
import { VibrantButton } from '../components/VibrantButton';
import { useRouter } from 'expo-router';
import { Lock, Eye, EyeOff, CheckCircle2 } from 'lucide-react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { supabase } from '../lib/supabase';

export default function ResetPasswordScreen() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleUpdate = async () => {
    if (!password || !confirmPassword) {
      Alert.alert('Required', 'Please fill in both fields.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Too Short', 'Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Mismatch', 'Passwords do not match.');
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (error) {
      Alert.alert('Error', error.message);
    } else {
      setDone(true);
      setTimeout(() => router.replace('/(tabs)'), 2000);
    }
  };

  if (done) {
    return (
      <Animated.View entering={FadeIn.duration(500)} style={styles.successContainer}>
        <View style={styles.successIcon}>
          <CheckCircle2 size={80} color={Colors.tertiary} />
        </View>
        <Text style={styles.successTitle}>Password Updated!</Text>
        <Text style={styles.successSubtitle}>Taking you back to the app…</Text>
      </Animated.View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <View style={styles.content}>
          <Animated.View entering={FadeInDown.duration(600)}>
            <Text style={styles.title}>Set New Password</Text>
            <Text style={styles.subtitle}>
              Choose a strong password for your account.
            </Text>
          </Animated.View>

          <Animated.View entering={FadeInDown.duration(600).delay(150)} style={styles.form}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>New Password</Text>
              <View style={styles.inputWrapper}>
                <Lock size={20} color={Colors.onSurfaceVariant} />
                <TextInput
                  placeholder="At least 6 characters"
                  placeholderTextColor={Colors.onSurfaceVariant + '80'}
                  style={styles.input}
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                />
                <TouchableOpacity onPress={() => setShowPassword(v => !v)}>
                  {showPassword
                    ? <EyeOff size={20} color={Colors.onSurfaceVariant} />
                    : <Eye size={20} color={Colors.onSurfaceVariant} />}
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Confirm Password</Text>
              <View style={[
                styles.inputWrapper,
                confirmPassword.length > 0 && password !== confirmPassword && styles.inputError,
              ]}>
                <Lock size={20} color={Colors.onSurfaceVariant} />
                <TextInput
                  placeholder="Repeat your password"
                  placeholderTextColor={Colors.onSurfaceVariant + '80'}
                  style={styles.input}
                  secureTextEntry={!showConfirm}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                />
                <TouchableOpacity onPress={() => setShowConfirm(v => !v)}>
                  {showConfirm
                    ? <EyeOff size={20} color={Colors.onSurfaceVariant} />
                    : <Eye size={20} color={Colors.onSurfaceVariant} />}
                </TouchableOpacity>
              </View>
              {confirmPassword.length > 0 && password !== confirmPassword && (
                <Text style={styles.errorText}>Passwords don't match</Text>
              )}
            </View>

            <VibrantButton
              title={loading ? 'UPDATING...' : 'UPDATE PASSWORD'}
              onPress={handleUpdate}
              disabled={loading}
              style={styles.updateBtn}
            />
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff' },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xxl,
    justifyContent: 'center',
  },
  title: { ...Typography.display, fontSize: 28, color: Colors.onSurface },
  subtitle: {
    ...Typography.body,
    color: Colors.onSurfaceVariant,
    marginTop: 8,
    lineHeight: 22,
  },
  form: { marginTop: Spacing.xxl },
  inputGroup: { marginBottom: Spacing.xl },
  label: { ...Typography.label, color: Colors.onSurface, marginBottom: 8, fontWeight: '700' },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderRadius: Rounding.lg,
    paddingHorizontal: Spacing.md,
    height: 56,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  inputError: { borderColor: Colors.error, borderWidth: 1.5 },
  input: {
    flex: 1,
    ...Typography.body,
    marginLeft: Spacing.sm,
    color: Colors.onSurface,
  },
  errorText: {
    ...Typography.label,
    color: Colors.error,
    marginTop: 6,
    fontSize: 12,
  },
  updateBtn: { width: '100%', marginTop: Spacing.sm },

  // Success state
  successContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xxl,
  },
  successIcon: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: Colors.tertiary + '10',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  successTitle: {
    ...Typography.display,
    fontSize: 28,
    textAlign: 'center',
    color: Colors.onSurface,
  },
  successSubtitle: {
    ...Typography.body,
    textAlign: 'center',
    color: Colors.onSurfaceVariant,
    marginTop: Spacing.md,
  },
});
