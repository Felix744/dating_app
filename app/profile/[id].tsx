import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, Image, TouchableOpacity, Dimensions,
  StatusBar, ActivityIndicator, Modal, Pressable, Alert, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Colors, Typography, Spacing } from '../../constants/theme';
import { X, Star, Heart, CheckCircle2, MoreVertical, Flag, Ban } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { supabase } from '../../lib/supabase';
import { formatLastSeen } from '../../lib/presence';

const { height } = Dimensions.get('window');

const REPORT_REASONS = [
  'Inappropriate photos',
  'Harassment or hate speech',
  'Fake profile or spam',
  'Underage user',
  'Scam or fraud',
  'Other',
];

type Profile = {
  id: string;
  full_name: string;
  birthday: string;
  avatar_url: string;
  interests: string[];
  location: string;
  last_seen: string | null;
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

export default function ProfileDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  const [showActions, setShowActions] = useState(false);
  const [showReportSheet, setShowReportSheet] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    loadProfile();
  }, [id]);

  const loadProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) setUserId(user.id);
      const { data } = await supabase
        .from('profiles')
        .select('id, full_name, birthday, avatar_url, interests, location, last_seen')
        .eq('id', id)
        .single();
      if (data) setProfile(data);
    } finally {
      setLoading(false);
    }
  };

  const handleLike = async () => {
    if (!profile || !userId) { router.back(); return; }
    try {
      await supabase.from('likes').insert({ liker_id: userId, liked_id: profile.id });
      const { data: mutual } = await supabase
        .from('likes')
        .select('id')
        .eq('liker_id', profile.id)
        .eq('liked_id', userId)
        .maybeSingle();
      if (mutual) {
        const { data: match } = await supabase
          .from('matches')
          .insert({ user1_id: userId, user2_id: profile.id })
          .select()
          .single();
        router.replace({
          pathname: '/match',
          params: { matchId: match?.id ?? '', matchedName: profile.full_name, matchedAvatar: profile.avatar_url },
        });
        return;
      }
    } catch {}
    router.back();
  };

  const handleBlock = async () => {
    if (!profile || !userId) return;
    setShowActions(false);
    Alert.alert(
      `Block ${profile.full_name?.split(' ')[0]}?`,
      'They will no longer appear in your discovery and you won\'t appear in theirs.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: async () => {
            setActionLoading(true);
            try {
              await supabase.from('blocks').upsert({ blocker_id: userId, blocked_id: profile.id });
              await supabase.from('likes').delete()
                .or(`and(liker_id.eq.${userId},liked_id.eq.${profile.id}),and(liker_id.eq.${profile.id},liked_id.eq.${userId})`);
              await supabase.from('matches').delete()
                .or(`and(user1_id.eq.${userId},user2_id.eq.${profile.id}),and(user1_id.eq.${profile.id},user2_id.eq.${userId})`);
              router.back();
            } catch {
              Alert.alert('Error', 'Could not block user. Please try again.');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleReport = async (reason: string) => {
    if (!profile || !userId) return;
    setActionLoading(true);
    try {
      await supabase.from('reports').insert({ reporter_id: userId, reported_id: profile.id, reason });
      await supabase.from('blocks').upsert({ blocker_id: userId, blocked_id: profile.id });
      await supabase.from('likes').delete()
        .or(`and(liker_id.eq.${userId},liked_id.eq.${profile.id}),and(liker_id.eq.${profile.id},liked_id.eq.${userId})`);
      await supabase.from('matches').delete()
        .or(`and(user1_id.eq.${userId},user2_id.eq.${profile.id}),and(user1_id.eq.${profile.id},user2_id.eq.${userId})`);
      setShowReportSheet(false);
      Alert.alert('Report Submitted', 'Thanks for keeping Vibrant safe. We\'ll review this shortly.');
      router.back();
    } catch {
      Alert.alert('Error', 'Could not submit report. Please try again.');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator color="#fff" />
      </View>
    );
  }

  const age = profile?.birthday ? getAge(profile.birthday) : null;
  const firstName = profile?.full_name?.split(' ')[0] || 'this person';
  const presence = formatLastSeen(profile?.last_seen);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {profile?.avatar_url ? (
        <Image source={{ uri: profile.avatar_url }} style={StyleSheet.absoluteFillObject} />
      ) : (
        <View style={[StyleSheet.absoluteFillObject, { backgroundColor: Colors.primary + '30' }]} />
      )}

      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.4)', 'rgba(0,0,0,0.8)']}
        style={styles.gradient}
      />

      <SafeAreaView style={styles.overlay}>
        <View style={styles.topContainer}>
          <View style={styles.progressContainer}>
            {[1, 2, 3, 4, 5].map((i) => (
              <View key={i} style={[styles.progressDash, i === 1 ? styles.activeDash : styles.inactiveDash]} />
            ))}
          </View>

          <View style={styles.topActions}>
            <TouchableOpacity style={styles.iconBtn} onPress={() => router.back()}>
              <X size={20} color="#ffffff" />
            </TouchableOpacity>
            <View style={styles.activeBadge}>
              <View style={[styles.greenDot, !presence.isOnline && styles.greyDot]} />
              <Text style={styles.activeText}>{presence.label}</Text>
            </View>
            <TouchableOpacity style={styles.iconBtn} onPress={() => setShowActions(true)}>
              <MoreVertical size={20} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.sidebar}>
          {[1, 2, 3, 4].map((i) => (
            <View key={i} style={[styles.dot, i === 1 ? styles.activeDot : styles.inactiveDot]} />
          ))}
        </View>

        <View style={styles.bottomContent}>
          <Animated.View entering={FadeInDown.delay(200)} style={styles.actionButtons}>
            <TouchableOpacity style={styles.circleBtn} onPress={() => router.back()}>
              <X size={32} color="#2a313d" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.circleBtn} onPress={handleLike}>
              <Star size={32} color="#FFD700" fill="#FFD700" />
            </TouchableOpacity>
            <TouchableOpacity style={[styles.circleBtn, styles.primaryBtn]} onPress={handleLike}>
              <Heart size={32} color="#ffffff" fill="#ffffff" />
            </TouchableOpacity>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(400)} style={styles.infoContainer}>
            <View style={styles.nameRow}>
              <Text style={styles.nameText}>
                {profile?.full_name || 'Unknown'}{age ? `, ${age}` : ''}
              </Text>
              <CheckCircle2 size={20} color="#3897f0" fill="#ffffff" />
            </View>
            <Text style={styles.bioText} numberOfLines={2}>
              {profile?.interests?.join(' • ') || profile?.location || ''}
            </Text>
            {profile?.location ? (
              <Text style={styles.locationText}>{profile.location}</Text>
            ) : null}
          </Animated.View>
        </View>
      </SafeAreaView>

      {/* Actions bottom sheet */}
      <Modal visible={showActions} transparent animationType="slide" onRequestClose={() => setShowActions(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setShowActions(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>{firstName}</Text>

            <TouchableOpacity
              style={styles.sheetOption}
              onPress={() => { setShowActions(false); setTimeout(() => setShowReportSheet(true), 300); }}
            >
              <View style={[styles.sheetIconWrap, { backgroundColor: '#FF6B6B20' }]}>
                <Flag size={20} color="#FF6B6B" />
              </View>
              <View style={styles.sheetOptionText}>
                <Text style={styles.sheetOptionTitle}>Report {firstName}</Text>
                <Text style={styles.sheetOptionSub}>Something feels wrong about this profile</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity style={styles.sheetOption} onPress={handleBlock}>
              <View style={[styles.sheetIconWrap, { backgroundColor: '#94a3b820' }]}>
                <Ban size={20} color="#64748b" />
              </View>
              <View style={styles.sheetOptionText}>
                <Text style={styles.sheetOptionTitle}>Block {firstName}</Text>
                <Text style={styles.sheetOptionSub}>They won't appear in your discovery</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.sheetOption, styles.cancelOption]} onPress={() => setShowActions(false)}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Report reason sheet */}
      <Modal visible={showReportSheet} transparent animationType="slide" onRequestClose={() => setShowReportSheet(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setShowReportSheet(false)}>
          <Pressable style={[styles.sheet, styles.reportSheet]} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Report {firstName}</Text>
            <Text style={styles.sheetSubtitle}>Why are you reporting this profile?</Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              {REPORT_REASONS.map((reason) => (
                <TouchableOpacity
                  key={reason}
                  style={styles.reasonOption}
                  onPress={() => handleReport(reason)}
                  disabled={actionLoading}
                >
                  <Text style={styles.reasonText}>{reason}</Text>
                  {actionLoading ? (
                    <ActivityIndicator size="small" color={Colors.primary} />
                  ) : (
                    <View style={styles.reasonArrow}>
                      <Text style={{ color: Colors.onSurfaceVariant, fontSize: 18 }}>›</Text>
                    </View>
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TouchableOpacity style={[styles.sheetOption, styles.cancelOption]} onPress={() => setShowReportSheet(false)}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  gradient: { position: 'absolute', left: 0, right: 0, bottom: 0, height: height * 0.5 },
  overlay: { flex: 1 },
  topContainer: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm },
  progressContainer: { flexDirection: 'row', gap: 4, marginBottom: Spacing.md },
  progressDash: { flex: 1, height: 3, borderRadius: 2 },
  activeDash: { backgroundColor: '#ffffff' },
  inactiveDash: { backgroundColor: 'rgba(255,255,255,0.3)' },
  topActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  greenDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#4ade80' },
  greyDot: { backgroundColor: 'rgba(255,255,255,0.5)' },
  activeText: { color: '#ffffff', fontSize: 12, fontWeight: '600' },
  sidebar: {
    position: 'absolute',
    right: Spacing.lg,
    top: height * 0.4,
    gap: 8,
    alignItems: 'center',
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  activeDot: { backgroundColor: Colors.primary, height: 20 },
  inactiveDot: { backgroundColor: 'rgba(255,255,255,0.5)' },
  bottomContent: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxl,
  },
  actionButtons: { flexDirection: 'row', justifyContent: 'center', gap: 20, marginBottom: Spacing.xl },
  circleBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 15,
    elevation: 10,
  },
  primaryBtn: { backgroundColor: Colors.primary },
  infoContainer: { alignItems: 'center', gap: 12 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nameText: { ...Typography.headline, color: '#ffffff', fontSize: 32 },
  bioText: {
    ...Typography.body,
    color: '#ffffff',
    textAlign: 'center',
    opacity: 0.9,
    fontSize: 14,
    lineHeight: 20,
    paddingHorizontal: 20,
  },
  locationText: { ...Typography.label, color: 'rgba(255,255,255,0.7)', fontSize: 13 },

  // Bottom sheets
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingBottom: 36,
    paddingTop: 12,
  },
  reportSheet: { maxHeight: height * 0.7 },
  sheetHandle: {
    width: 40,
    height: 4,
    backgroundColor: 'rgba(0,0,0,0.12)',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },
  sheetTitle: { ...Typography.headline, fontSize: 18, color: Colors.onSurface, paddingHorizontal: Spacing.xl, marginBottom: 4 },
  sheetSubtitle: { ...Typography.body, fontSize: 13, color: Colors.onSurfaceVariant, paddingHorizontal: Spacing.xl, marginBottom: Spacing.md },
  sheetOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: 14,
    gap: Spacing.md,
  },
  sheetIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetOptionText: { flex: 1 },
  sheetOptionTitle: { ...Typography.body, fontWeight: '600', color: Colors.onSurface, fontSize: 15 },
  sheetOptionSub: { ...Typography.label, color: Colors.onSurfaceVariant, fontSize: 12, marginTop: 2 },
  cancelOption: {
    justifyContent: 'center',
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  cancelText: { ...Typography.body, color: Colors.onSurfaceVariant, fontWeight: '600', fontSize: 15, textAlign: 'center' },
  reasonOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  reasonText: { ...Typography.body, fontSize: 15, color: Colors.onSurface },
  reasonArrow: { width: 24, alignItems: 'center' },
});
