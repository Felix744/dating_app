import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Image,
  TextInput, TouchableOpacity, ActivityIndicator, Alert,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Colors, Typography, Spacing, Rounding } from '../../constants/theme';
import { supabase } from '../../lib/supabase';
import { Search, Ban, CheckCircle, Trash2, RefreshCw } from 'lucide-react-native';

type User = {
  id:         string;
  full_name:  string;
  avatar_url: string;
  location:   string;
  birthday:   string;
  created_at: string;
  is_banned:  boolean;
  match_count?: number;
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

export default function AdminUsers() {
  const [users,   setUsers]   = useState<User[]>([]);
  const [query,   setQuery]   = useState('');
  const [loading, setLoading] = useState(true);
  const [filter,  setFilter]  = useState<'all' | 'active' | 'banned'>('all');

  useFocusEffect(
    useCallback(() => { loadUsers(); }, [])
  );

  const loadUsers = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('profiles')
      .select('id, full_name, avatar_url, location, birthday, created_at, is_banned')
      .order('created_at', { ascending: false });
    setUsers(data ?? []);
    setLoading(false);
  };

  const toggleBan = async (user: User) => {
    const action = user.is_banned ? 'unban' : 'ban';
    Alert.alert(
      `${action.charAt(0).toUpperCase() + action.slice(1)} User`,
      `Are you sure you want to ${action} ${user.full_name ?? 'this user'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: action.charAt(0).toUpperCase() + action.slice(1),
          style: user.is_banned ? 'default' : 'destructive',
          onPress: async () => {
            const { error } = await supabase
              .from('profiles')
              .update({ is_banned: !user.is_banned })
              .eq('id', user.id);
            if (error) {
              Alert.alert('Error', error.message);
            } else {
              setUsers(prev =>
                prev.map(u => u.id === user.id ? { ...u, is_banned: !u.is_banned } : u)
              );
            }
          },
        },
      ]
    );
  };

  const deleteUser = (user: User) => {
    Alert.alert(
      'Delete User',
      `Permanently delete ${user.full_name ?? 'this user'}? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const { error } = await supabase
              .from('profiles')
              .delete()
              .eq('id', user.id);
            if (error) {
              Alert.alert('Error', error.message);
            } else {
              setUsers(prev => prev.filter(u => u.id !== user.id));
            }
          },
        },
      ]
    );
  };

  const displayed = users.filter(u => {
    const matchesFilter =
      filter === 'all' ||
      (filter === 'active' && !u.is_banned) ||
      (filter === 'banned' && u.is_banned);
    const matchesQuery =
      !query ||
      u.full_name?.toLowerCase().includes(query.toLowerCase()) ||
      u.location?.toLowerCase().includes(query.toLowerCase());
    return matchesFilter && matchesQuery;
  });

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.pageTitle}>Users</Text>
          <Text style={styles.pageSubtitle}>{users.length} total members</Text>
        </View>
        <TouchableOpacity style={styles.refreshBtn} onPress={loadUsers} disabled={loading}>
          <RefreshCw size={16} color={Colors.onSurfaceVariant} />
        </TouchableOpacity>
      </View>

      {/* Search + filters */}
      <View style={styles.toolbar}>
        <View style={styles.searchBar}>
          <Search size={18} color={Colors.onSurfaceVariant} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name or location…"
            placeholderTextColor={Colors.onSurfaceVariant + '80'}
            value={query}
            onChangeText={setQuery}
          />
        </View>

        <View style={styles.filters}>
          {(['all', 'active', 'banned'] as const).map(f => (
            <TouchableOpacity
              key={f}
              style={[styles.filterChip, filter === f && styles.filterChipActive]}
              onPress={() => setFilter(f)}
            >
              <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Table */}
      <View style={styles.table}>
        {/* Head */}
        <View style={[styles.row, styles.head]}>
          <Text style={[styles.th, { flex: 3 }]}>User</Text>
          <Text style={[styles.th, { flex: 1 }]}>Age</Text>
          <Text style={[styles.th, { flex: 2 }]}>Location</Text>
          <Text style={[styles.th, { flex: 2 }]}>Joined</Text>
          <Text style={[styles.th, { flex: 1 }]}>Status</Text>
          <Text style={[styles.th, { flex: 2, textAlign: 'right' }]}>Actions</Text>
        </View>

        {loading ? (
          <View style={styles.center}><ActivityIndicator color={Colors.primary} /></View>
        ) : displayed.length === 0 ? (
          <View style={styles.center}>
            <Text style={styles.emptyText}>
              {query || filter !== 'all' ? 'No users match your search.' : 'No users yet.'}
            </Text>
          </View>
        ) : (
          displayed.map((user) => (
            <View key={user.id} style={styles.row}>
              {/* User */}
              <View style={[styles.cell, { flex: 3, flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
                {user.avatar_url ? (
                  <Image source={{ uri: user.avatar_url }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, { backgroundColor: Colors.primary + '20', justifyContent: 'center', alignItems: 'center' }]}>
                    <Text style={styles.avatarInitial}>
                      {(user.full_name ?? '?').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.userName} numberOfLines={1}>{user.full_name ?? '—'}</Text>
                  <Text style={styles.userId} numberOfLines={1}>{user.id.slice(0, 8)}…</Text>
                </View>
              </View>

              <Text style={[styles.td, { flex: 1 }]}>{getAge(user.birthday)}</Text>
              <Text style={[styles.td, { flex: 2 }]} numberOfLines={1}>{user.location || '—'}</Text>
              <Text style={[styles.td, { flex: 2 }]}>{fmtDate(user.created_at)}</Text>

              {/* Status */}
              <View style={[styles.cell, { flex: 1 }]}>
                <View style={[styles.badge, user.is_banned ? styles.badgeBanned : styles.badgeActive]}>
                  <Text style={[styles.badgeText, user.is_banned ? styles.badgeTextBanned : styles.badgeTextActive]}>
                    {user.is_banned ? 'Banned' : 'Active'}
                  </Text>
                </View>
              </View>

              {/* Actions */}
              <View style={[styles.cell, { flex: 2, flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }]}>
                <TouchableOpacity
                  style={[styles.actionBtn, user.is_banned ? styles.actionUnban : styles.actionBan]}
                  onPress={() => toggleBan(user)}
                >
                  {user.is_banned
                    ? <CheckCircle size={14} color={Colors.tertiary} />
                    : <Ban size={14} color={Colors.error} />}
                  <Text style={[styles.actionText, { color: user.is_banned ? Colors.tertiary : Colors.error }]}>
                    {user.is_banned ? 'Unban' : 'Ban'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => deleteUser(user)}
                >
                  <Trash2 size={14} color={Colors.onSurfaceVariant} />
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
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
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#ffffff',
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)',
  },

  toolbar: { gap: Spacing.md, marginBottom: Spacing.lg },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: Rounding.lg,
    paddingHorizontal: Spacing.md,
    height: 48,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    ...Typography.body,
    fontSize: 14,
    color: Colors.onSurface,
  },
  filters: { flexDirection: 'row', gap: Spacing.sm },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 99,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  filterChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterText: { ...Typography.label, color: Colors.onSurfaceVariant, fontSize: 13 },
  filterTextActive: { color: '#ffffff', fontWeight: '700' },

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
  head: {
    backgroundColor: '#f8f9fb',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.04)',
  },
  center: { padding: 40, alignItems: 'center' },
  emptyText: { ...Typography.body, color: Colors.onSurfaceVariant },

  th: { ...Typography.label, color: Colors.onSurfaceVariant, fontSize: 11, letterSpacing: 0.5 },
  cell: {},
  td: { ...Typography.body, color: Colors.onSurface, fontSize: 14 },

  avatar: { width: 38, height: 38, borderRadius: 10 },
  avatarInitial: { ...Typography.label, color: Colors.primary, fontWeight: '700' },
  userName: { ...Typography.body, color: Colors.onSurface, fontSize: 14, fontWeight: '600' },
  userId: { ...Typography.label, color: Colors.onSurfaceVariant, fontSize: 11 },

  badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  badgeActive: { backgroundColor: Colors.tertiary + '15' },
  badgeBanned: { backgroundColor: Colors.error + '15' },
  badgeText: { ...Typography.label, fontSize: 11, fontWeight: '700' },
  badgeTextActive: { color: Colors.tertiary },
  badgeTextBanned: { color: Colors.error },

  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  actionBan:   { borderColor: Colors.error + '40',   backgroundColor: Colors.error + '08' },
  actionUnban: { borderColor: Colors.tertiary + '40', backgroundColor: Colors.tertiary + '08' },
  actionText: { ...Typography.label, fontSize: 12, fontWeight: '700' },
  deleteBtn: {
    width: 32, height: 32, borderRadius: 8,
    justifyContent: 'center', alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.04)',
  },
});
