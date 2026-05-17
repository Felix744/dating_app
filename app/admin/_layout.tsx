import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ActivityIndicator, Platform,
} from 'react-native';
import { Slot, useRouter, usePathname } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { Colors, Typography, Spacing } from '../../constants/theme';
import {
  LayoutDashboard, Users, LogOut, ShieldOff, Megaphone,
} from 'lucide-react-native';

const NAV = [
  { label: 'Dashboard',  icon: LayoutDashboard, path: '/admin' },
  { label: 'Users',      icon: Users,            path: '/admin/users' },
  { label: 'Adverts',    icon: Megaphone,        path: '/admin/adverts' },
];

export default function AdminLayout() {
  const router   = useRouter();
  const pathname = usePathname();
  const [loading,  setLoading]  = useState(true);
  const [isAdmin,  setIsAdmin]  = useState(false);
  const [adminName, setAdminName] = useState('');

  useEffect(() => { checkAdmin(); }, []);

  const checkAdmin = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { setLoading(false); return; }

    const { data: adminRow } = await supabase
      .from('admins')
      .select('user_id')
      .eq('user_id', session.user.id)
      .single();

    if (adminRow) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', session.user.id)
        .single();
      setAdminName(profile?.full_name ?? session.user.email ?? 'Admin');
      setIsAdmin(true);
    }
    setLoading(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace('/');
  };

  /* ── loading ── */
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  /* ── access denied ── */
  if (!isAdmin) {
    return (
      <View style={styles.center}>
        <ShieldOff size={64} color={Colors.error} />
        <Text style={styles.deniedTitle}>Access Denied</Text>
        <Text style={styles.deniedSub}>
          You don't have admin privileges.{'\n'}Log in with an admin account.
        </Text>
        <TouchableOpacity style={styles.deniedBtn} onPress={() => router.replace('/login')}>
          <Text style={styles.deniedBtnText}>Go to Login</Text>
        </TouchableOpacity>
      </View>
    );
  }

  /* ── admin shell ── */
  return (
    <View style={styles.shell}>
      {/* Sidebar */}
      <View style={styles.sidebar}>
        <View style={styles.brand}>
          <Text style={styles.brandName}>⚡ Vibrant</Text>
          <View style={styles.adminBadge}>
            <Text style={styles.adminBadgeText}>ADMIN</Text>
          </View>
        </View>

        <Text style={styles.sectionLabel}>NAVIGATION</Text>
        <View style={styles.nav}>
          {NAV.map(({ label, icon: Icon, path }) => {
            const active = pathname === path || (path === '/admin' && pathname === '/admin/');
            return (
              <TouchableOpacity
                key={label}
                style={[styles.navItem, active && styles.navItemActive]}
                onPress={() => router.push(path as any)}
              >
                <Icon size={18} color={active ? '#ffffff' : 'rgba(255,255,255,0.55)'} />
                <Text style={[styles.navLabel, active && styles.navLabelActive]}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.sidebarFooter}>
          <View style={styles.adminInfo}>
            <View style={styles.adminAvatar}>
              <Text style={styles.adminAvatarText}>
                {adminName.charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.adminInfoName} numberOfLines={1}>{adminName}</Text>
              <Text style={styles.adminInfoRole}>Administrator</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <LogOut size={16} color="rgba(255,255,255,0.5)" />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Main content */}
      <View style={styles.main}>
        <Slot />
      </View>
    </View>
  );
}

const SIDEBAR_W = 240;
const SIDEBAR_BG = '#1a0f2e';

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f4f5f7',
    gap: Spacing.md,
    padding: Spacing.xl,
  },
  deniedTitle: { ...Typography.headline, fontSize: 24, color: Colors.onSurface },
  deniedSub: {
    ...Typography.body,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 22,
  },
  deniedBtn: {
    marginTop: Spacing.lg,
    paddingHorizontal: 32,
    paddingVertical: 14,
    backgroundColor: Colors.primary,
    borderRadius: 99,
  },
  deniedBtnText: { ...Typography.label, color: '#fff', fontSize: 14, fontWeight: '700' },

  shell: {
    flex: 1,
    flexDirection: 'row',
    height: (Platform.OS === 'web' ? '100vh' : '100%') as any,
    backgroundColor: '#f4f5f7',
  },

  /* Sidebar */
  sidebar: {
    width: SIDEBAR_W,
    backgroundColor: SIDEBAR_BG,
    paddingVertical: Spacing.xl,
    height: (Platform.OS === 'web' ? '100vh' : '100%') as any,
    position: (Platform.OS === 'web' ? 'sticky' : 'relative') as any,
    top: 0,
  },
  brand: {
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  brandName: {
    ...Typography.headline,
    color: '#ffffff',
    fontSize: 20,
  },
  adminBadge: {
    alignSelf: 'flex-start',
    marginTop: 4,
    backgroundColor: Colors.primary + '40',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  adminBadgeText: {
    ...Typography.label,
    color: Colors.primaryContainer,
    fontSize: 9,
    letterSpacing: 1,
  },
  sectionLabel: {
    ...Typography.label,
    color: 'rgba(255,255,255,0.3)',
    fontSize: 10,
    letterSpacing: 1.5,
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
    marginTop: Spacing.md,
  },
  nav: { paddingHorizontal: Spacing.sm, gap: 4 },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    borderRadius: 12,
    gap: Spacing.sm,
  },
  navItemActive: { backgroundColor: Colors.primary },
  navLabel: {
    ...Typography.body,
    color: 'rgba(255,255,255,0.55)',
    fontSize: 14,
    fontWeight: '600',
  },
  navLabelActive: { color: '#ffffff' },

  sidebarFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    gap: Spacing.sm,
  },
  adminInfo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  adminAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  adminAvatarText: { ...Typography.label, color: '#fff', fontWeight: '700' },
  adminInfoName: { ...Typography.body, color: '#fff', fontSize: 13, fontWeight: '600' },
  adminInfoRole: { ...Typography.label, color: 'rgba(255,255,255,0.4)', fontSize: 11 },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  logoutText: { ...Typography.label, color: 'rgba(255,255,255,0.5)', fontSize: 13 },

  /* Main */
  main: {
    flex: 1,
    overflowY: (Platform.OS === 'web' ? 'auto' : undefined) as any,
  },
});
