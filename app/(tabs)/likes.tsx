import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, Image, TouchableOpacity, Dimensions, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, Rounding } from '../../constants/theme';
import { SoftCard } from '../../components/SoftCard';
import { Heart } from 'lucide-react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { formatLastSeen } from '../../lib/presence';

const { width } = Dimensions.get('window');
const columnWidth = (width - Spacing.lg * 2 - Spacing.md) / 2;

type LikeProfile = {
  id: string;
  full_name: string;
  birthday: string;
  avatar_url: string;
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

export default function LikesScreen() {
  const router = useRouter();
  const [likers, setLikers] = useState<LikeProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      loadLikers();
    }, [])
  );

  const loadLikers = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Get IDs of people who already matched with me — exclude them from likes
      const { data: matchData } = await supabase
        .from('matches')
        .select('user1_id, user2_id')
        .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`);

      const matchedIds = new Set<string>(
        (matchData ?? []).map(m => m.user1_id === user.id ? m.user2_id : m.user1_id)
      );

      // Get likes where I haven't already liked back (unmatched likes)
      const { data: likesData } = await supabase
        .from('likes')
        .select('liker_id')
        .eq('liked_id', user.id);

      if (!likesData || likesData.length === 0) {
        setLikers([]);
        return;
      }

      // Filter out already-matched users
      const unmatched = likesData
        .map(l => l.liker_id)
        .filter(id => !matchedIds.has(id));

      if (unmatched.length === 0) {
        setLikers([]);
        return;
      }

      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, birthday, avatar_url, location, last_seen')
        .in('id', unmatched);

      setLikers(profiles || []);
    } catch {
      setLikers([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Likes You</Text>
        <Text style={styles.subtitle}>
          {loading ? '' : likers.length > 0
            ? `${likers.length} ${likers.length === 1 ? 'person wants' : 'people want'} to connect with you.`
            : 'Keep exploring to get likes!'}
        </Text>
      </View>

      {loading ? (
        <View style={styles.emptyState}>
          <ActivityIndicator color={Colors.primary} />
        </View>
      ) : likers.length === 0 ? (
        <View style={styles.emptyState}>
          <Heart size={56} color={Colors.onSurfaceVariant + '40'} />
          <Text style={styles.emptyTitle}>No new likes</Text>
          <Text style={styles.emptySubtitle}>Keep exploring to get more likes!</Text>
        </View>
      ) : (
        <FlatList
          data={likers}
          keyExtractor={item => item.id}
          numColumns={2}
          contentContainerStyle={styles.listContent}
          columnWrapperStyle={styles.columnWrapper}
          renderItem={({ item }) => {
            const age = getAge(item.birthday);
            const presence = formatLastSeen(item.last_seen);
            return (
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => router.push(`/profile/${item.id}`)}
              >
                <SoftCard style={styles.likeCard}>
                  {item.avatar_url ? (
                    <Image source={{ uri: item.avatar_url }} style={styles.likeImage} />
                  ) : (
                    <View style={[styles.likeImage, { backgroundColor: Colors.primary + '20' }]} />
                  )}
                  <View style={styles.cardOverlay}>
                    <View style={styles.heartIcon}>
                      <Heart size={18} color="#ffffff" fill="#ffffff" />
                    </View>
                    <Text style={styles.nameText} numberOfLines={1}>
                      {item.full_name?.split(' ')[0]}{age > 0 ? `, ${age}` : ''}
                    </Text>
                    {item.location ? (
                      <Text style={styles.locationText} numberOfLines={1}>{item.location}</Text>
                    ) : null}
                    <View style={styles.presenceRow}>
                      <View style={[styles.presenceDot, presence.isOnline ? styles.presenceDotOnline : styles.presenceDotOffline]} />
                      <Text style={styles.presenceText} numberOfLines={1}>{presence.label}</Text>
                    </View>
                  </View>
                </SoftCard>
              </TouchableOpacity>
            );
          }}
          ListFooterComponent={<View style={{ height: 100 }} />}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  title: { ...Typography.headline, fontSize: 28, color: Colors.onSurface },
  subtitle: { ...Typography.body, fontSize: 14, color: Colors.onSurfaceVariant, marginTop: 4 },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.xl },
  emptyTitle: { ...Typography.title, color: Colors.onSurface, textAlign: 'center' },
  emptySubtitle: { ...Typography.body, color: Colors.onSurfaceVariant, textAlign: 'center', fontSize: 14 },
  listContent: { paddingHorizontal: Spacing.lg },
  columnWrapper: { justifyContent: 'space-between', marginBottom: Spacing.md },
  likeCard: { width: columnWidth, height: 240, padding: 0, borderRadius: 24, position: 'relative', overflow: 'hidden' },
  likeImage: { width: '100%', height: '100%', borderRadius: 24 },
  cardOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: Spacing.sm,
    paddingBottom: Spacing.md,
    backgroundColor: 'rgba(0,0,0,0.32)',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  heartIcon: {
    position: 'absolute',
    top: -20,
    right: 12,
    backgroundColor: Colors.secondary,
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nameText: { ...Typography.title, color: '#ffffff', fontSize: 16 },
  locationText: { ...Typography.label, color: 'rgba(255,255,255,0.75)', fontSize: 11, marginTop: 2 },
  presenceRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  presenceDot: { width: 6, height: 6, borderRadius: 3 },
  presenceDotOnline: { backgroundColor: '#4ade80' },
  presenceDotOffline: { backgroundColor: 'rgba(255,255,255,0.45)' },
  presenceText: { ...Typography.label, color: 'rgba(255,255,255,0.8)', fontSize: 10 },
});
