import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, Dimensions, StatusBar, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Colors, Typography, Spacing } from '../../constants/theme';
import { X, Star, Heart, CheckCircle2 } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { supabase } from '../../lib/supabase';

const { width, height } = Dimensions.get('window');

type Profile = {
  id: string;
  full_name: string;
  birthday: string;
  avatar_url: string;
  interests: string[];
  location: string;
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

  useEffect(() => {
    loadProfile();
  }, [id]);

  const loadProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) setUserId(user.id);

      const { data } = await supabase
        .from('profiles')
        .select('id, full_name, birthday, avatar_url, interests, location')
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
          params: {
            matchId: match?.id ?? '',
            matchedName: profile.full_name,
            matchedAvatar: profile.avatar_url,
          },
        });
        return;
      }
    } catch {}
    router.back();
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator color="#fff" />
      </View>
    );
  }

  const age = profile?.birthday ? getAge(profile.birthday) : null;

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
            <TouchableOpacity style={styles.closeIconBtn} onPress={() => router.back()}>
              <X size={20} color="#ffffff" />
            </TouchableOpacity>
            <View style={styles.activeBadge}>
              <View style={styles.greenDot} />
              <Text style={styles.activeText}>Recently Active</Text>
            </View>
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
  closeIconBtn: {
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
  locationText: {
    ...Typography.label,
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
  },
});
