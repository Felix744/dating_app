import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, Rounding } from '../constants/theme';
import { VibrantButton } from '../components/VibrantButton';
import { SoftCard } from '../components/SoftCard';
import { useRouter } from 'expo-router';
import { ChevronLeft, Crown, Check, Heart, Zap, Infinity } from 'lucide-react-native';
import Animated, { FadeInUp, ZoomIn } from 'react-native-reanimated';

const { width } = Dimensions.get('window');

const PLANS = [
  { id: '1', title: 'Monthly', price: '$14.99', period: '/ mo', popular: false },
  { id: '2', title: '6 Months', price: '$9.99', period: '/ mo', popular: true, save: 'Save 33%' },
  { id: '3', title: 'Yearly', price: '$7.49', period: '/ mo', popular: false, save: 'Save 50%' },
];

const FEATURES = [
  { icon: Heart, text: 'See who already likes you' },
  { icon: Infinity, text: 'Unlimited likes every day' },
  { icon: Zap, text: '1 Free Boost every month' },
  { icon: Crown, text: 'Hide ads and enjoy seamless experience' },
];

export default function PremiumScreen() {
  const router = useRouter();
  const [selectedPlan, setSelectedPlan] = useState('2');

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <ChevronLeft size={24} color={Colors.onSurface} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Premium</Text>
          <View style={{ width: 44 }} />
        </View>

        <View style={styles.heroSection}>
          <Animated.View entering={ZoomIn.duration(800)} style={styles.crownContainer}>
            <Crown size={48} color="#ffffff" fill="#ffffff" />
          </Animated.View>
          <Text style={styles.heroTitle}>Upgrade to Premium</Text>
          <Text style={styles.heroSubtitle}>Unlock exclusive features and find your match faster.</Text>
        </View>

        <View style={styles.featuresSection}>
          {FEATURES.map((feature, i) => (
            <Animated.View key={i} entering={FadeInUp.delay(200 + i * 100)} style={styles.featureItem}>
              <View style={styles.featureIcon}>
                <feature.icon size={20} color={Colors.primary} />
              </View>
              <Text style={styles.featureText}>{feature.text}</Text>
            </Animated.View>
          ))}
        </View>

        <View style={styles.plansSection}>
          <Text style={styles.sectionTitle}>Choose a Plan</Text>
          <View style={styles.plansContainer}>
            {PLANS.map((plan) => (
              <TouchableOpacity 
                key={plan.id} 
                activeOpacity={0.9} 
                onPress={() => setSelectedPlan(plan.id)}
                style={styles.planWrapper}
              >
                <SoftCard 
                  style={[
                    styles.planCard, 
                    selectedPlan === plan.id && styles.planCardActive
                  ]}
                  variant={selectedPlan === plan.id ? 'elevated' : 'outline'}
                >
                  {plan.popular && <View style={styles.popularBadge}><Text style={styles.popularText}>BEST VALUE</Text></View>}
                  <Text style={[styles.planTitle, selectedPlan === plan.id && styles.textActive]}>{plan.title}</Text>
                  <View style={styles.priceRow}>
                    <Text style={[styles.price, selectedPlan === plan.id && styles.textActive]}>{plan.price}</Text>
                    <Text style={[styles.period, selectedPlan === plan.id && styles.textActive]}>{plan.period}</Text>
                  </View>
                  {plan.save && <Text style={styles.saveText}>{plan.save}</Text>}
                </SoftCard>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>

      <View style={styles.footer}>
        <VibrantButton 
          title="CONTINUE" 
          onPress={() => router.push('/payment')} 
          style={styles.button}
        />
        <Text style={styles.footerHint}>Recurring billing, cancel anytime.</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  backBtn: {
    padding: Spacing.xs,
  },
  headerTitle: {
    ...Typography.title,
    fontSize: 18,
  },
  heroSection: {
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg,
    marginBottom: Spacing.xl,
  },
  crownContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: Colors.secondary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.lg,
    shadowColor: Colors.secondary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  heroTitle: {
    ...Typography.display,
    fontSize: 28,
    color: Colors.onSurface,
    textAlign: 'center',
  },
  heroSubtitle: {
    ...Typography.body,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    marginTop: 8,
  },
  featuresSection: {
    paddingHorizontal: Spacing.xl,
    gap: Spacing.md,
    marginBottom: Spacing.xxl,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary + '10',
    justifyContent: 'center',
    alignItems: 'center',
  },
  featureText: {
    ...Typography.body,
    fontWeight: '600',
    color: Colors.onSurface,
  },
  plansSection: {
    paddingHorizontal: Spacing.lg,
  },
  sectionTitle: {
    ...Typography.title,
    fontSize: 18,
    marginBottom: Spacing.md,
    marginLeft: Spacing.sm,
  },
  plansContainer: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  planWrapper: {
    flex: 1,
  },
  planCard: {
    height: 160,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.sm,
    borderRadius: 24,
  },
  planCardActive: {
    borderColor: Colors.primary,
    borderWidth: 2,
    backgroundColor: Colors.primary + '05',
  },
  popularBadge: {
    position: 'absolute',
    top: -10,
    backgroundColor: Colors.secondary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  popularText: {
    ...Typography.label,
    color: '#ffffff',
    fontSize: 8,
    fontWeight: '800',
  },
  planTitle: {
    ...Typography.label,
    color: Colors.onSurfaceVariant,
    marginBottom: 8,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  price: {
    ...Typography.headline,
    fontSize: 20,
    color: Colors.onSurface,
  },
  period: {
    ...Typography.label,
    color: Colors.onSurfaceVariant,
    fontSize: 10,
  },
  saveText: {
    ...Typography.label,
    color: Colors.tertiary,
    marginTop: 4,
    fontSize: 10,
    fontWeight: '700',
  },
  textActive: {
    color: Colors.primary,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: Spacing.xl,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.05)',
  },
  button: {
    width: '100%',
  },
  footerHint: {
    ...Typography.label,
    textAlign: 'center',
    color: Colors.onSurfaceVariant,
    marginTop: 12,
    fontSize: 10,
  },
});
