import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, Dimensions } from 'react-native';
import { Colors, Typography, Spacing } from '../constants/theme';
import { VibrantButton } from '../components/VibrantButton';
import { useRouter, useLocalSearchParams } from 'expo-router';
import Animated, { FadeIn, ZoomIn, FadeInUp } from 'react-native-reanimated';
import { Heart } from 'lucide-react-native';
import { supabase } from '../lib/supabase';

const { width, height } = Dimensions.get('window');

export default function MatchScreen() {
  const router = useRouter();
  const { matchId, matchedName, matchedAvatar } = useLocalSearchParams<{
    matchId: string;
    matchedName: string;
    matchedAvatar: string;
  }>();
  const [myAvatar, setMyAvatar] = useState<string | null>(null);

  useEffect(() => {
    const loadMyAvatar = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from('profiles')
        .select('avatar_url')
        .eq('id', user.id)
        .single();
      if (data) setMyAvatar(data.avatar_url);
    };
    loadMyAvatar();
  }, []);

  return (
    <View style={styles.container}>
      <Animated.View entering={FadeIn.duration(1000)} style={styles.background}>
        <View style={styles.blob1} />
        <View style={styles.blob2} />
      </Animated.View>

      <View style={styles.content}>
        <Animated.View entering={ZoomIn.delay(300).duration(800)} style={styles.heartIcon}>
          <Heart size={48} color="#ffffff" fill="#ffffff" />
        </Animated.View>

        <Animated.Text entering={FadeInUp.delay(500)} style={styles.title}>It's a Match!</Animated.Text>
        <Animated.Text entering={FadeInUp.delay(700)} style={styles.subtitle}>
          You and {matchedName || 'them'} have liked each other.
        </Animated.Text>

        <View style={styles.avatarRow}>
          <Animated.View entering={ZoomIn.delay(900)} style={styles.avatarWrapper}>
            {myAvatar ? (
              <Image source={{ uri: myAvatar }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, { backgroundColor: 'rgba(255,255,255,0.3)' }]} />
            )}
          </Animated.View>
          <Animated.View entering={ZoomIn.delay(1100)} style={[styles.avatarWrapper, styles.avatarOverlap]}>
            {matchedAvatar ? (
              <Image source={{ uri: matchedAvatar }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, { backgroundColor: 'rgba(255,255,255,0.3)' }]} />
            )}
          </Animated.View>
        </View>

        <View style={styles.actions}>
          <VibrantButton
            title="SEND A MESSAGE"
            onPress={() => {
              if (matchId) {
                router.replace(`/chat/${matchId}`);
              } else {
                router.replace('/(tabs)/messages');
              }
            }}
            style={styles.button}
          />
          <TouchableOpacity onPress={() => router.replace('/(tabs)')} style={styles.keepPlaying}>
            <Text style={styles.keepPlayingText}>Keep Browsing</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.primary },
  background: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  blob1: {
    position: 'absolute',
    top: -100,
    right: -100,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  blob2: {
    position: 'absolute',
    bottom: -100,
    left: -100,
    width: 400,
    height: 400,
    borderRadius: 200,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  heartIcon: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  title: { ...Typography.display, color: '#ffffff', textAlign: 'center', fontSize: 40 },
  subtitle: {
    ...Typography.body,
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
    marginTop: Spacing.sm,
    fontSize: 18,
  },
  avatarRow: { flexDirection: 'row', marginTop: Spacing.xxl, marginBottom: Spacing.xxl },
  avatarWrapper: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 6,
    borderColor: '#ffffff',
    overflow: 'hidden',
  },
  avatar: { width: '100%', height: '100%' },
  avatarOverlap: { marginLeft: -40 },
  actions: { width: '100%', gap: Spacing.md },
  button: { backgroundColor: '#ffffff' },
  keepPlaying: { padding: Spacing.md, alignItems: 'center' },
  keepPlayingText: { ...Typography.body, color: '#ffffff', fontWeight: '700' },
});
