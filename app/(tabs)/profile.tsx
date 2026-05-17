import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Image, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, Rounding } from '../../constants/theme';
import { SoftCard } from '../../components/SoftCard';
import { Settings, Edit3, Shield, CreditCard, HelpCircle, LogOut, ChevronRight, Crown, AlertTriangle, Megaphone } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';

type Profile = {
  full_name: string;
  birthday: string;
  avatar_url: string;
  location: string;
  interests: string[];
  account_status: string | null;
};

const getAge = (birthday: string): number => {
  if (!birthday) return 0;
  const today = new Date();
  const birth = new Date(birthday);
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age;
};

export default function ProfileScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from('profiles')
        .select('full_name, birthday, avatar_url, location, interests, account_status')
        .eq('id', user.id)
        .single();
      if (data) setProfile(data);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: () => supabase.auth.signOut() },
    ]);
  };

  const age = profile?.birthday ? getAge(profile.birthday) : null;

  const menuItems = [
    { icon: Edit3,      label: 'Edit Profile',       color: Colors.primary,          onPress: () => router.push('/onboarding') },
    { icon: Shield,     label: 'Privacy & Safety',   color: Colors.tertiary,         onPress: () => {} },
    { icon: CreditCard, label: 'Subscription',       color: Colors.secondary,        onPress: () => router.push('/premium') },
    { icon: Megaphone,  label: 'Advertise with Us',  color: '#f59e0b',               onPress: () => router.push('/advertise' as any) },
    { icon: Settings,   label: 'Settings',           color: Colors.onSurfaceVariant, onPress: () => {} },
    { icon: HelpCircle, label: 'Help Center',        color: Colors.onSurfaceVariant, onPress: () => {} },
  ];

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {profile?.account_status === 'warned' && (
          <View style={styles.warningBanner}>
            <AlertTriangle size={20} color="#92400e" />
            <View style={styles.warningText}>
              <Text style={styles.warningTitle}>Account Warning</Text>
              <Text style={styles.warningBody}>
                Your account has received a warning due to reports from other users.
                Further violations may result in a suspension. Please review our Community Guidelines.
              </Text>
            </View>
          </View>
        )}

        <View style={styles.header}>
          <Text style={styles.title}>Profile</Text>
          <TouchableOpacity style={styles.settingsBtn}>
            <Settings size={24} color={Colors.onSurface} />
          </TouchableOpacity>
        </View>

        <View style={styles.profileInfo}>
          <View style={styles.avatarContainer}>
            {profile?.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, { backgroundColor: Colors.primary + '20' }]} />
            )}
            <TouchableOpacity style={styles.editBadge} onPress={() => router.push('/onboarding')}>
              <Edit3 size={16} color="#ffffff" />
            </TouchableOpacity>
          </View>
          <Text style={styles.userName}>
            {profile?.full_name || 'Your Name'}{age ? `, ${age}` : ''}
          </Text>
          <Text style={styles.userBio}>
            {profile?.location || 'Add your location'}
          </Text>
        </View>

        <TouchableOpacity
          activeOpacity={0.9}
          style={styles.premiumCardContainer}
          onPress={() => router.push('/premium')}
        >
          <SoftCard style={styles.premiumCard}>
            <View style={styles.premiumInfo}>
              <View style={styles.crownIcon}>
                <Crown size={24} color="#ffffff" fill="#ffffff" />
              </View>
              <View>
                <Text style={styles.premiumTitle}>Upgrade to Premium</Text>
                <Text style={styles.premiumSubtitle}>See who likes you and more!</Text>
              </View>
            </View>
            <ChevronRight size={20} color="#ffffff" />
          </SoftCard>
        </TouchableOpacity>

        <View style={styles.menuContainer}>
          {menuItems.map((item, index) => (
            <TouchableOpacity key={index} activeOpacity={0.6} onPress={item.onPress}>
              <SoftCard style={styles.menuItem} variant="outline">
                <View style={styles.menuLeft}>
                  <View style={[styles.menuIconContainer, { backgroundColor: item.color + '10' }]}>
                    <item.icon size={20} color={item.color} />
                  </View>
                  <Text style={styles.menuLabel}>{item.label}</Text>
                </View>
                <ChevronRight size={18} color={Colors.onSurfaceVariant} />
              </SoftCard>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity style={styles.logoutBtn} activeOpacity={0.6} onPress={handleLogout}>
          <LogOut size={20} color={Colors.error} />
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scrollContent: { padding: Spacing.lg },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: 20,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  warningText: { flex: 1, gap: 4 },
  warningTitle: { ...Typography.title, fontSize: 15, color: '#92400e', fontWeight: '700' },
  warningBody: { ...Typography.body, fontSize: 13, color: '#78350f', lineHeight: 19 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  title: { ...Typography.headline, fontSize: 28 },
  settingsBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  profileInfo: { alignItems: 'center', marginBottom: Spacing.xl },
  avatarContainer: { position: 'relative', marginBottom: Spacing.md },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 4,
    borderColor: '#ffffff',
  },
  editBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: Colors.primary,
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#ffffff',
  },
  userName: { ...Typography.title, fontSize: 22, color: Colors.onSurface },
  userBio: { ...Typography.body, fontSize: 14, color: Colors.onSurfaceVariant, marginTop: 4 },
  premiumCardContainer: { marginBottom: Spacing.xl },
  premiumCard: {
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.lg,
    borderRadius: 24,
  },
  premiumInfo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  crownIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  premiumTitle: { ...Typography.title, color: '#ffffff', fontSize: 18 },
  premiumSubtitle: { ...Typography.body, color: 'rgba(255,255,255,0.8)', fontSize: 12 },
  menuContainer: { gap: Spacing.sm },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: '#ffffff',
    borderRadius: 20,
  },
  menuLeft: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  menuIconContainer: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  menuLabel: { ...Typography.body, fontWeight: '600', color: Colors.onSurface },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xxl,
    marginBottom: Spacing.md,
  },
  logoutText: { ...Typography.body, fontWeight: '700', color: Colors.error },
  bottomSpacer: { height: 100 },
});
