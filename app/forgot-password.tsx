import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, Rounding } from '../constants/theme';
import { VibrantButton } from '../components/VibrantButton';
import { useRouter } from 'expo-router';
import { ChevronLeft, Mail, CheckCircle2 } from 'lucide-react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { supabase } from '../lib/supabase';
import * as Linking from 'expo-linking';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSend = async () => {
    if (!email.trim()) {
      Alert.alert('Required', 'Please enter your email address.');
      return;
    }

    setLoading(true);
    const redirectTo = Linking.createURL('');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo,
    });
    setLoading(false);

    if (error) {
      Alert.alert('Error', error.message);
    } else {
      setSent(true);
    }
  };

  if (sent) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ChevronLeft size={24} color={Colors.onSurface} />
          </TouchableOpacity>
        </View>

        <Animated.View entering={FadeIn.duration(600)} style={styles.successContainer}>
          <View style={styles.successIcon}>
            <CheckCircle2 size={64} color={Colors.tertiary} />
          </View>
          <Text style={styles.successTitle}>Check your inbox</Text>
          <Text style={styles.successSubtitle}>
            We sent a password reset link to{'\n'}
            <Text style={styles.emailHighlight}>{email}</Text>
          </Text>
          <Text style={styles.successHint}>
            Tap the link in the email to set a new password. Check your spam folder if you don't see it.
          </Text>

          <TouchableOpacity style={styles.resendBtn} onPress={() => setSent(false)}>
            <Text style={styles.resendText}>Didn't get it? Try again</Text>
          </TouchableOpacity>

          <VibrantButton
            title="BACK TO LOGIN"
            onPress={() => router.replace('/login')}
            variant="outline"
            style={styles.backToLoginBtn}
          />
        </Animated.View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ChevronLeft size={24} color={Colors.onSurface} />
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          <Animated.View entering={FadeInDown.duration(600)}>
            <Text style={styles.title}>Forgot Password?</Text>
            <Text style={styles.subtitle}>
              Enter your email and we'll send you a link to reset your password.
            </Text>
          </Animated.View>

          <Animated.View entering={FadeInDown.duration(600).delay(150)} style={styles.form}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email Address</Text>
              <View style={styles.inputWrapper}>
                <Mail size={20} color={Colors.onSurfaceVariant} />
                <TextInput
                  placeholder="Enter your email"
                  placeholderTextColor={Colors.onSurfaceVariant + '80'}
                  style={styles.input}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  value={email}
                  onChangeText={setEmail}
                />
              </View>
            </View>

            <VibrantButton
              title={loading ? 'SENDING...' : 'SEND RESET LINK'}
              onPress={handleSend}
              disabled={loading}
              style={styles.sendBtn}
            />
          </Animated.View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Remember your password?</Text>
          <TouchableOpacity onPress={() => router.replace('/login')}>
            <Text style={styles.loginLink}>Log In</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff' },
  header: { padding: Spacing.md },
  backBtn: { padding: Spacing.sm },
  content: { flex: 1, paddingHorizontal: Spacing.xl, paddingTop: Spacing.lg },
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
  input: {
    flex: 1,
    ...Typography.body,
    marginLeft: Spacing.sm,
    color: Colors.onSurface,
  },
  sendBtn: { width: '100%' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: Spacing.xl,
    gap: 4,
  },
  footerText: { ...Typography.body, fontSize: 14, color: Colors.onSurfaceVariant },
  loginLink: { ...Typography.body, fontSize: 14, color: Colors.primary, fontWeight: '700' },

  // Success state
  successContainer: {
    flex: 1,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: Spacing.xxl,
  },
  successIcon: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: Colors.tertiary + '10',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  successTitle: {
    ...Typography.display,
    fontSize: 28,
    color: Colors.onSurface,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  successSubtitle: {
    ...Typography.body,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.md,
  },
  emailHighlight: { color: Colors.onSurface, fontWeight: '700' },
  successHint: {
    ...Typography.label,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: Spacing.xxl,
  },
  resendBtn: { marginBottom: Spacing.lg, padding: Spacing.sm },
  resendText: { ...Typography.body, color: Colors.primary, fontWeight: '600', fontSize: 14 },
  backToLoginBtn: { width: '100%' },
});
