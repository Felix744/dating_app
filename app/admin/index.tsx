import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  Image, ActivityIndicator, TouchableOpacity,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Colors, Typography, Spacing, Rounding } from '../../constants/theme';
import { supabase } from '../../lib/supabase';
import { Users, Heart, MessageCircle, TrendingUp, RefreshCw } from 'lucide-react-native';

type Stats = {
  totalUsers:    number;
  totalMatches:  number;
  totalMessages: number;
  newToday:      number;
};

type RecentUser = {
  id:         string;
  full_name:  string;
  avatar_url: string;
  location:   string;
  birthday:   string;
  created_at: string;
  is_banned:  boolean;
};

const getAge = (birthday: string) => {
  if (!birthday) return '—';
  const today = new Date();
  const birth = new Date(birthday);
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
};

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export default function AdminDashboard() {
  const router = useRouter();
  const [stats,       setStats]       = useState<Stats | null>(null);
  const [recentUsers, setRecentUsers] = useState<RecentUser[]>([]);
  const [loading,     setLoading]     = useState(true);

  useFocusEffect(
    useCallback(() => { load(); }, [])
  );

  const load = async () => {
    setLoading(true);
    await Promise.all([loadStats(), loadRecentUsers()]);
    setLoading(false);
  };

  const loadStats = async () => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [
      { count: totalUsers },
      { count: totalMatches },
      { count: totalMessages },
      { count: newToday },
    ] = await Promise.all([
      supabase.from('profiles').select('*', { count: 'exact', head: true }),
      supabase.from('matches').select('*', { count: 'exact', head: true }),
      supabase.from('messages').select('*', { count: 'exact', head: true }),
      supabase.from('profiles').select('*', { count: 'exact', head: true })
        .gte('created_at', todayStart.toISOString()),
    ]);

    setStats({
      totalUsers:    totalUsers    ?? 0,
      totalMatches:  totalMatches  ?? 0,
      totalMessages: totalMessages ?? 0,
      newToday:      newToday      ?? 0,
    });
  };

  const loadRecentUsers = async () => {
    const { data } = await supabase
      .from('profiles')
      .select('id, full_name, avatar_url, location, birthday, created_at, is_banned')
      .order('created_at', { ascending: false })
      .limit(8);
    setRecentUsers(data ?? []);
  };

  const STAT_CARDS = stats ? [
    { label: 'Total Users',    value: stats.totalUsers,    icon: Users,         color: Colors.primary },
    { label: 'Total Matches',  value: stats.totalMatches,  icon: Heart,         color: Colors.secondary },
    { label: 'Messages Sent',  value: stats.totalMessages, icon: MessageCircle, color: Colors.tertiary },
    { label: 'New Today',      value: stats.newToday,      icon: TrendingUp,    color: '#f59e0b' },
  ] : [];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.pageTitle}>Dashboard</Text>
          <Text style={styles.pageSubtitle}>
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
          </Text>
        </View>
        <TouchableOpacity style={styles.refreshBtn} onPress={load} disabled={loading}>
          <RefreshCw size={16} color={Colors.onSurfaceVariant} />
        </TouchableOpacity>
      </View>

      {/* Stats grid */}
      {loading && !stats ? (
        <View style={styles.loadingBox}><ActivityIndicator color={Colors.primary} /></View>
      ) : (
        <View style={styles.statsGrid}>
          {STAT_CARDS.map(({ label, value, icon: Icon, color }) => (
            <View key={label} style={styles.statCard}>
              <View style={[styles.statIconBg, { backgroundColor: color + '15' }]}>
                <Icon size={22} color={color} />
              </View>
              <Text style={styles.statValue}>{value.toLocaleString()}</Text>
              <Text style={styles.statLabel}>{label}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Recent signups */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Sign-ups</Text>
          <TouchableOpacity onPress={() => router.push('/admin/users')}>
            <Text style={styles.sectionLink}>View all →</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.table}>
          {/* Table head */}
          <View style={[styles.tableRow, styles.tableHead]}>
            <Text style={[styles.th, { flex: 2 }]}>User</Text>
            <Text style={[styles.th, { flex: 1 }]}>Age</Text>
            <Text style={[styles.th, { flex: 2 }]}>Location</Text>
            <Text style={[styles.th, { flex: 2 }]}>Joined</Text>
            <Text style={[styles.th, { flex: 1 }]}>Status</Text>
          </View>

          {loading ? (
            <View style={styles.tableLoading}>
              <ActivityIndicator color={Colors.primary} />
            </View>
          ) : recentUsers.length === 0 ? (
            <View style={styles.tableEmpty}>
              <Text style={styles.emptyText}>No users yet</Text>
            </View>
          ) : (
            recentUsers.map((user) => (
              <TouchableOpacity
                key={user.id}
                style={styles.tableRow}
                onPress={() => router.push('/admin/users')}
                activeOpacity={0.6}
              >
                <View style={[styles.td, { flex: 2, flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
                  {user.avatar_url ? (
                    <Image source={{ uri: user.avatar_url }} style={styles.rowAvatar} />
                  ) : (
                    <View style={[styles.rowAvatar, { backgroundColor: Colors.primary + '20' }]}>
                      <Text style={styles.avatarInitial}>
                        {(user.full_name ?? '?').charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <Text style={styles.tdName} numberOfLines={1}>{user.full_name ?? '—'}</Text>
                </View>
                <Text style={[styles.tdText, { flex: 1 }]}>{getAge(user.birthday)}</Text>
                <Text style={[styles.tdText, { flex: 2 }]} numberOfLines={1}>
                  {user.location || '—'}
                </Text>
                <Text style={[styles.tdText, { flex: 2 }]}>{fmtDate(user.created_at)}</Text>
                <View style={[styles.td, { flex: 1 }]}>
                  <View style={[
                    styles.statusBadge,
                    user.is_banned ? styles.statusBanned : styles.statusActive,
                  ]}>
                    <Text style={[
                      styles.statusText,
                      user.is_banned ? styles.statusTextBanned : styles.statusTextActive,
                    ]}>
                      {user.is_banned ? 'Banned' : 'Active'}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f5f7' },
  content: { padding: Spacing.xl, paddingBottom: 60 },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.xl,
  },
  pageTitle: { ...Typography.headline, fontSize: 26, color: Colors.onSurface },
  pageSubtitle: { ...Typography.body, color: Colors.onSurfaceVariant, fontSize: 13, marginTop: 2 },
  refreshBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },

  loadingBox: { height: 120, justifyContent: 'center', alignItems: 'center' },

  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  statCard: {
    flex: 1,
    minWidth: 140,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: Spacing.lg,
    gap: Spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  statIconBg: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statValue: { ...Typography.headline, fontSize: 28, color: Colors.onSurface },
  statLabel: { ...Typography.label, color: Colors.onSurfaceVariant, fontSize: 12 },

  section: { gap: Spacing.md },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: { ...Typography.title, fontSize: 18, color: Colors.onSurface },
  sectionLink: { ...Typography.label, color: Colors.primary, fontWeight: '700', fontSize: 13 },

  table: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  tableHead: {
    backgroundColor: '#f8f9fb',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.04)',
  },
  tableLoading: { padding: 32, alignItems: 'center' },
  tableEmpty: { padding: 32, alignItems: 'center' },
  emptyText: { ...Typography.body, color: Colors.onSurfaceVariant },

  th: { ...Typography.label, color: Colors.onSurfaceVariant, fontSize: 11, letterSpacing: 0.5 },
  td: { justifyContent: 'center' },
  tdText: { ...Typography.body, color: Colors.onSurface, fontSize: 14 },
  tdName: { ...Typography.body, color: Colors.onSurface, fontSize: 14, fontWeight: '600', flex: 1 },

  rowAvatar: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: { ...Typography.label, color: Colors.primary, fontWeight: '700' },

  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  statusActive: { backgroundColor: Colors.tertiary + '15' },
  statusBanned: { backgroundColor: Colors.error + '15' },
  statusText: { ...Typography.label, fontSize: 11, fontWeight: '700' },
  statusTextActive: { color: Colors.tertiary },
  statusTextBanned: { color: Colors.error },
});
