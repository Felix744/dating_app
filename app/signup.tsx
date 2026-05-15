import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, Rounding } from '../constants/theme';
import { VibrantButton } from '../components/VibrantButton';
import { useRouter } from 'expo-router';
import { ChevronLeft, Mail, Lock, Eye, EyeOff, User } from 'lucide-react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { supabase } from '../lib/supabase';

export default function SignupScreen() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSignup = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please enter both email and password');
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
    });

    if (error) {
      Alert.alert('Signup Failed', error.message);
      setLoading(false);
    } else {
      Alert.alert(
        'Check Your Email',
        'We sent a confirmation link to ' + email + '. Tap it to activate your account, then come back to log in.',
        [{ text: 'OK', onPress: () => router.replace('/login') }]
      );
    }
  };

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
          <Animated.View entering={FadeIn.duration(800)}>
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>Join Vibrant and find your perfect match.</Text>
          </Animated.View>

          <View style={styles.form}>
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
                  value={email}
                  onChangeText={setEmail}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Password</Text>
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
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                  {showPassword ? <EyeOff size={20} color={Colors.onSurfaceVariant} /> : <Eye size={20} color={Colors.onSurfaceVariant} />}
                </TouchableOpacity>
              </View>
            </View>

            <VibrantButton 
              title={loading ? "CREATING ACCOUNT..." : "SIGN UP"} 
              onPress={handleSignup} 
              style={styles.signupBtn}
              disabled={loading}
            />
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Already have an account?</Text>
          <TouchableOpacity onPress={() => router.push('/login')}>
            <Text style={styles.loginText}>Log In</Text>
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
  subtitle: { ...Typography.body, color: Colors.onSurfaceVariant, marginTop: 4 },
  form: { marginTop: Spacing.xxl },
  inputGroup: { marginBottom: Spacing.xl },
  label: { ...Typography.label, color: Colors.onSurface, marginBottom: 8, fontWeight: '700' },
  inputWrapper: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.background, borderRadius: Rounding.lg, paddingHorizontal: Spacing.md, height: 56, borderWidth: 1, borderColor: 'rgba(0, 0, 0, 0.05)' },
  input: { flex: 1, ...Typography.body, marginLeft: Spacing.sm, color: Colors.onSurface },
  signupBtn: { width: '100%', marginTop: Spacing.md },
  footer: { flexDirection: 'row', justifyContent: 'center', paddingVertical: Spacing.xl, gap: 4 },
  footerText: { ...Typography.body, fontSize: 14, color: Colors.onSurfaceVariant },
  loginText: { ...Typography.body, fontSize: 14, color: Colors.primary, fontWeight: '700' },
});
