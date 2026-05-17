import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  ScrollView, ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing } from '../constants/theme';
import { ShieldX, LogOut, Send, Clock, CheckCircle, XCircle } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../lib/supabase';

type Appeal = {
  status: 'pending' | 'approved' | 'rejected';
  submitted_at: string;
  reviewer_note: string | null;
};

const MIN_CHARS = 100;

export default function BannedScreen() {
  const router = useRouter();
  const [appeal, setAppeal] = useState<Appeal | null>(null);
  const [appealText, setAppealText] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadAppealStatus();
  }, []);

  const loadAppealStatus = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from('ban_appeals')
        .select('status, submitted_at, reviewer_note')
        .eq('user_id', user.id)
        .order('submitted_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (data) setAppeal(data as Appeal);
    } finally {
      setLoading(false);
    }
  };

  const submitAppeal = async () => {
    const trimmed = appealText.trim();
    if (trimmed.length < MIN_CHARS) {
      Alert.alert('Too short', `Please provide at least ${MIN_CHARS} characters explaining your case.`);
      return;
    }
    setSubmitting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: bannedRecord } = await supabase
        .from('banned_accounts')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();

      const { error } = await supabase.from('ban_appeals').insert({
        user_id: user.id,
        banned_account_id: bannedRecord?.id ?? null,
        appeal_text: trimmed,
      });

      if (error) throw error;
      setAppeal({ status: 'pending', submitted_at: new Date().toISOString(), reviewer_note: null });
    } catch {
      Alert.alert('Error', 'Could not submit your appeal. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace('/');
  };

  const renderAppealSection = () => {
    if (loading) {
      return <ActivityIndicator color="#ef4444" style={{ marginTop: Spacing.xl }} />;
    }

    if (!appeal) {
      return (
        <View style={styles.appealSection}>
          <Text style={styles.appealTitle}>Submit an Appeal</Text>
          <Text style={styles.appealSubtitle}>
            If you believe your account was banned in error, explain your case below.
            Our Trust &amp; Safety team will review it within 5–7 business days.
          </Text>

          <TextInput
            style={styles.textarea}
            placeholder="Explain why you believe this ban is unjust. Be specific and include any relevant context..."
            placeholderTextColor={Colors.onSurfaceVariant + '80'}
            multiline
            value={appealText}
            onChangeText={setAppealText}
            textAlignVertical="top"
          />
          <Text style={[styles.charCount, appealText.length >= MIN_CHARS && styles.charCountOk]}>
            {appealText.trim().length} / {MIN_CHARS} min characters
          </Text>

          <TouchableOpacity
            style={[styles.submitBtn, (submitting || appealText.trim().length < MIN_CHARS) && styles.submitBtnDisabled]}
            onPress={submitAppeal}
            disabled={submitting || appealText.trim().length < MIN_CHARS}
          >
            {submitting
              ? <ActivityIndicator color="#ffffff" size="small" />
              : <><Send size={18} color="#ffffff" /><Text style={styles.submitText}>Submit Appeal</Text></>
            }
          </TouchableOpacity>
        </View>
      );
    }

    if (appeal.status === 'pending') {
      return (
        <View style={styles.statusCard}>
          <Clock size={28} color="#f59e0b" />
          <Text style={styles.statusTitle}>Appeal Under Review</Text>
          <Text style={styles.statusBody}>
            Your appeal was submitted on{' '}
            {new Date(appeal.submitted_at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}.
            Our team will respond within 5–7 business days.
          </Text>
        </View>
      );
    }

    if (appeal.status === 'approved') {
      return (
        <View style={[styles.statusCard, styles.statusCardGreen]}>
          <CheckCircle size={28} color="#16a34a" />
          <Text style={[styles.statusTitle, { color: '#14532d' }]}>Appeal Approved</Text>
          <Text style={[styles.statusBody, { color: '#166534' }]}>
            Your account has been reinstated. Log out and log back in to access Vibrant.
          </Text>
        </View>
      );
    }

    if (appeal.status === 'rejected') {
      return (
        <View style={[styles.statusCard, styles.statusCardRed]}>
          <XCircle size={28} color="#dc2626" />
          <Text style={[styles.statusTitle, { color: '#7f1d1d' }]}>Appeal Rejected</Text>
          {appeal.reviewer_note ? (
            <Text style={[styles.statusBody, { color: '#991b1b' }]}>
              {appeal.reviewer_note}
            </Text>
          ) : (
            <Text style={[styles.statusBody, { color: '#991b1b' }]}>
              After review, our team determined the ban was warranted. This decision is final.
            </Text>
          )}
        </View>
      );
    }

    return null;
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.iconWrap}>
            <ShieldX size={52} color="#ef4444" />
          </View>

          <Text style={styles.title}>Account Banned</Text>
          <Text style={styles.subtitle}>
            Your account has been permanently removed from Vibrant due to repeated violations
            of our Community Guidelines.
          </Text>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Why this happened</Text>
            <Text style={styles.cardBody}>
              Your account accumulated multiple reports from other users. After a 30-day suspension,
              further violations were reported — resulting in this permanent ban.
            </Text>
          </View>

          {renderAppealSection()}

          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <LogOut size={18} color="#ef4444" />
            <Text style={styles.logoutText}>Log Out</Text>
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff5f5' },
  content: {
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xxl,
    gap: Spacing.lg,
  },
  iconWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#fee2e2',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  title: { ...Typography.headline, fontSize: 28, color: '#7f1d1d', textAlign: 'center' },
  subtitle: { ...Typography.body, color: '#991b1b', textAlign: 'center', lineHeight: 22, fontSize: 15 },
  card: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#fecaca',
    gap: Spacing.sm,
  },
  cardTitle: { ...Typography.title, color: '#1c1c1e', fontSize: 15, fontWeight: '700' },
  cardBody: { ...Typography.body, color: Colors.onSurfaceVariant, fontSize: 13, lineHeight: 20 },

  // Appeal form
  appealSection: { width: '100%', gap: Spacing.md },
  appealTitle: { ...Typography.title, fontSize: 18, color: '#1c1c1e' },
  appealSubtitle: { ...Typography.body, fontSize: 13, color: Colors.onSurfaceVariant, lineHeight: 19 },
  textarea: {
    width: '100%',
    minHeight: 140,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    padding: Spacing.md,
    ...Typography.body,
    fontSize: 14,
    color: Colors.onSurface,
  },
  charCount: { ...Typography.label, fontSize: 12, color: Colors.onSurfaceVariant, alignSelf: 'flex-end' },
  charCountOk: { color: '#16a34a' },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primary,
    paddingVertical: 16,
    borderRadius: 50,
  },
  submitBtnDisabled: { opacity: 0.45 },
  submitText: { ...Typography.body, color: '#ffffff', fontWeight: '700', fontSize: 15 },

  // Status cards
  statusCard: {
    width: '100%',
    backgroundColor: '#fffbeb',
    borderRadius: 20,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#fde68a',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  statusCardGreen: { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' },
  statusCardRed: { backgroundColor: '#fff5f5', borderColor: '#fecaca' },
  statusTitle: { ...Typography.title, fontSize: 17, color: '#78350f', fontWeight: '700', textAlign: 'center' },
  statusBody: { ...Typography.body, fontSize: 13, color: '#78350f', textAlign: 'center', lineHeight: 20 },

  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderWidth: 1.5,
    borderColor: '#ef4444',
    paddingHorizontal: Spacing.xxl,
    paddingVertical: 14,
    borderRadius: 50,
    marginTop: Spacing.sm,
  },
  logoutText: { ...Typography.body, color: '#ef4444', fontWeight: '700', fontSize: 16 },
});
