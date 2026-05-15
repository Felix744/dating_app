import React from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing } from '../constants/theme';
import { VibrantButton } from '../components/VibrantButton';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';

const { width, height } = Dimensions.get('window');

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <View style={styles.imageContainer}>
        <Image
          source={require('../vibrant_dating_welcome_hero_1777992717414.png')}
          style={styles.heroImage}
        />
        <LinearGradient
          colors={['transparent', 'rgba(0,0,0,0.3)', 'rgba(0,0,0,0.9)']}
          style={styles.gradientOverlay}
        />
      </View>

      <SafeAreaView style={styles.contentContainer}>
        <View style={styles.content}>
          <Animated.View entering={FadeInDown.duration(800).delay(200)}>
            <Text style={styles.brand}>Vibrant</Text>
            <Text style={styles.title}>Find your perfect connection.</Text>
            <Text style={styles.subtitle}>
              Join thousands of people finding meaningful relationships every day.
            </Text>
          </Animated.View>

          <Animated.View entering={FadeInDown.duration(800).delay(400)} style={styles.actions}>
            <VibrantButton
              title="GET STARTED"
              onPress={() => router.push('/signup')}
              style={styles.button}
            />
            <TouchableOpacity style={styles.loginBtn} onPress={() => router.push('/login')}>
              <Text style={styles.loginText}>
                Already have an account? <Text style={styles.loginTextBold}>Log In</Text>
              </Text>
            </TouchableOpacity>
          </Animated.View>

          <Text style={styles.footer}>
            By continuing, you agree to our Terms and Privacy Policy.
          </Text>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  imageContainer: { ...StyleSheet.absoluteFillObject },
  heroImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  gradientOverlay: { ...StyleSheet.absoluteFillObject },
  contentContainer: { flex: 1 },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.xl,
    justifyContent: 'flex-end',
    paddingBottom: 40,
    alignItems: 'center',
  },
  brand: {
    ...Typography.display,
    color: '#ffffff',
    fontSize: 24,
    textAlign: 'center',
    marginBottom: Spacing.sm,
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  title: {
    ...Typography.display,
    textAlign: 'center',
    color: '#ffffff',
    fontSize: 36,
    lineHeight: 44,
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  subtitle: {
    ...Typography.body,
    textAlign: 'center',
    color: 'rgba(255,255,255,0.8)',
    marginTop: Spacing.md,
    lineHeight: 24,
    fontSize: 16,
  },
  actions: { width: '100%', marginTop: Spacing.xl, gap: Spacing.md },
  button: { width: '100%', height: 56 },
  loginBtn: { alignItems: 'center', padding: Spacing.sm },
  loginText: { ...Typography.body, fontSize: 14, color: 'rgba(255,255,255,0.7)' },
  loginTextBold: { color: '#ffffff', fontWeight: '700' },
  footer: {
    ...Typography.label,
    fontSize: 11,
    color: 'rgba(255,255,255,0.5)',
    textAlign: 'center',
    marginTop: Spacing.xl,
  },
});
