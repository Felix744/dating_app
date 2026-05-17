import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing } from '../constants/theme';
import { Clock, AlertTriangle, LogOut } from 'lucide-react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { supabase } from '../lib/supabase';

function daysUntil(dateStr: string): number {
  const diff = new Date(dateStr).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / 86_400_000));
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString(undefined, {
    day: 'numeric', month: 'long', year: 'numeric',
  });
}

export default function SuspendedScreen() {
  const router = useRouter();
  const { until } = useLocalSearchParams<{ until: string }>();
  const [days, setDays] = useState(until ? daysUntil(until) : 30);

  useEffect(() => {
    if (!until) return;
    const interval = setInterval(() => setDays(daysUntil(until)), 60_000);
    return () => clearInterval(interval);
  }, [until]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace('/');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.iconWrap}>
          <Clock size={48} color="#f59e0b" />
        </View>

        <Text style={styles.title}>Account Suspended</Text>
        <Text style={styles.subtitle}>
          Your account has been suspended due to multiple community guideline violations.
        </Text>

        <View style={styles.card}>
          <View style={styles.cardRow}>
            <AlertTriangle size={18} color="#f59e0b" />
            <Text style={styles.cardLabel}>Suspension ends</Text>
          </View>
          <Text style={styles.dateText}>{until ? formatDate(until) : '—'}</Text>
          <View style={styles.daysWrap}>
            <Text style={styles.daysNumber}>{days}</Text>
            <Text style={styles.daysLabel}>{days === 1 ? 'day' : 'days'} remaining</Text>
          </View>
        </View>

        <Text style={styles.note}>
          During this suspension you cannot use Vibrant. After it ends, your account will be automatically
          reinstated. Any further violations may result in a permanent ban.
        </Text>

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <LogOut size={20} color="#ffffff" />
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>

        <Text style={styles.support}>
          Believe this is a mistake?{'\n'}Contact us at support@vibrant.app
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fffbeb' },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    gap: Spacing.lg,
  },
  iconWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#fef3c7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  title: { ...Typography.headline, fontSize: 28, color: '#92400e', textAlign: 'center' },
  subtitle: { ...Typography.body, color: '#78350f', textAlign: 'center', lineHeight: 22, fontSize: 15 },
  card: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: Spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#fde68a',
    gap: Spacing.sm,
  },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardLabel: { ...Typography.label, color: '#92400e', fontWeight: '700', fontSize: 13 },
  dateText: { ...Typography.title, color: '#1c1c1e', fontSize: 20, fontWeight: '700' },
  daysWrap: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 4 },
  daysNumber: { ...Typography.headline, fontSize: 40, color: '#f59e0b', lineHeight: 44 },
  daysLabel: { ...Typography.body, color: Colors.onSurfaceVariant, fontSize: 16 },
  note: { ...Typography.body, color: '#78350f', textAlign: 'center', fontSize: 13, lineHeight: 20, opacity: 0.8 },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: '#f59e0b',
    paddingHorizontal: Spacing.xxl,
    paddingVertical: 16,
    borderRadius: 50,
    marginTop: Spacing.md,
  },
  logoutText: { ...Typography.body, color: '#ffffff', fontWeight: '700', fontSize: 16 },
  support: { ...Typography.label, color: '#92400e', textAlign: 'center', fontSize: 12, opacity: 0.7, lineHeight: 18 },
});
