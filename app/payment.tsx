import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, Rounding } from '../constants/theme';
import { VibrantButton } from '../components/VibrantButton';
import { SoftCard } from '../components/SoftCard';
import { useRouter } from 'expo-router';
import { ChevronLeft, CreditCard, ShieldCheck, CheckCircle2 } from 'lucide-react-native';

export default function PaymentScreen() {
  const router = useRouter();
  const [success, setSuccess] = useState(false);

  const handlePay = () => {
    setSuccess(true);
    setTimeout(() => {
      router.replace('/(tabs)');
    }, 2000);
  };

  if (success) {
    return (
      <View style={styles.successContainer}>
        <View style={styles.successIcon}>
          <CheckCircle2 size={80} color={Colors.tertiary} />
        </View>
        <Text style={styles.successTitle}>Payment Successful!</Text>
        <Text style={styles.successSubtitle}>Welcome to Premium. Enjoy your new features!</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ChevronLeft size={24} color={Colors.onSurface} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Confirmation</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <SoftCard style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Plan Summary</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Premium 6 Months</Text>
            <Text style={styles.summaryValue}>$59.94</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Tax (0%)</Text>
            <Text style={styles.summaryValue}>$0.00</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total Amount</Text>
            <Text style={styles.totalValue}>$59.94</Text>
          </View>
        </SoftCard>

        <Text style={styles.sectionTitle}>Payment Method</Text>
        <TouchableOpacity activeOpacity={0.8}>
          <SoftCard style={styles.methodCard} variant="outline">
            <View style={styles.methodLeft}>
              <CreditCard size={24} color={Colors.primary} />
              <View>
                <Text style={styles.methodTitle}>•••• •••• •••• 4242</Text>
                <Text style={styles.methodSubtitle}>Expires 12/26</Text>
              </View>
            </View>
            <View style={styles.radioActive} />
          </SoftCard>
        </TouchableOpacity>

        <View style={styles.secureContainer}>
          <ShieldCheck size={20} color={Colors.tertiary} />
          <Text style={styles.secureText}>Secure checkout powered by Stripe.</Text>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <VibrantButton 
          title="CONFIRM & PAY" 
          onPress={handlePay} 
          style={styles.button}
        />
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
  content: {
    padding: Spacing.lg,
  },
  summaryCard: {
    padding: Spacing.lg,
    marginBottom: Spacing.xl,
  },
  summaryTitle: {
    ...Typography.title,
    fontSize: 18,
    marginBottom: Spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  summaryLabel: {
    ...Typography.body,
    color: Colors.onSurfaceVariant,
  },
  summaryValue: {
    ...Typography.body,
    color: Colors.onSurface,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    marginVertical: Spacing.md,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    ...Typography.title,
    fontSize: 16,
  },
  totalValue: {
    ...Typography.headline,
    fontSize: 24,
    color: Colors.primary,
  },
  sectionTitle: {
    ...Typography.title,
    fontSize: 18,
    marginBottom: Spacing.md,
  },
  methodCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.background,
  },
  methodLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  methodTitle: {
    ...Typography.body,
    fontWeight: '700',
  },
  methodSubtitle: {
    ...Typography.label,
    color: Colors.onSurfaceVariant,
  },
  radioActive: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 6,
    borderColor: Colors.primary,
    backgroundColor: '#ffffff',
  },
  secureContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xl,
  },
  secureText: {
    ...Typography.label,
    color: Colors.onSurfaceVariant,
  },
  footer: {
    padding: Spacing.xl,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.05)',
  },
  button: {
    width: '100%',
  },
  successContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xxl,
  },
  successIcon: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: Colors.tertiary + '10',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  successTitle: {
    ...Typography.display,
    fontSize: 28,
    textAlign: 'center',
    color: Colors.onSurface,
  },
  successSubtitle: {
    ...Typography.body,
    textAlign: 'center',
    color: Colors.onSurfaceVariant,
    marginTop: Spacing.md,
  },
});
