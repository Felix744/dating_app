import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity,
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing } from '../constants/theme';
import { ArrowLeft, Upload, CheckCircle, Copy } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as Clipboard from 'expo-clipboard';
import { supabase } from '../lib/supabase';
import { AD_PACKAGES, AdPackage } from '../constants/adPackages';

const CLOUDINARY_CLOUD = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME ?? '';
const CLOUDINARY_PRESET = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET ?? '';

const MOMO_NUMBER = '055 XXX XXXX';
const MOMO_NAME = 'Vibrant App Ltd';

function generateRef(): string {
  return 'ADV-' + Math.random().toString(36).substr(2, 6).toUpperCase();
}

async function uploadToCloudinary(uri: string): Promise<string> {
  const formData = new FormData();
  formData.append('file', { uri, type: 'image/jpeg', name: 'ad.jpg' } as any);
  formData.append('upload_preset', CLOUDINARY_PRESET);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD}/image/upload`, {
    method: 'POST',
    body: formData,
  });
  const data = await res.json();
  if (!data.secure_url) throw new Error('Upload failed');
  return data.secure_url;
}

type Step = 'form' | 'payment' | 'done';

export default function AdvertiseScreen() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('form');

  // form state
  const [selectedPkg, setSelectedPkg] = useState<AdPackage | null>(null);
  const [company, setCompany] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);

  // async state
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [paymentRef, setPaymentRef] = useState('');

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]) {
      setImageUri(result.assets[0].uri);
    }
  };

  const handleSubmit = async () => {
    if (!selectedPkg) {
      Alert.alert('Select a package', 'Please choose an advertising package first.');
      return;
    }
    const trimCompany = company.trim();
    const trimEmail = contactEmail.trim();
    const trimTitle = title.trim();
    const trimLink = linkUrl.trim();

    if (!trimCompany || !trimEmail || !trimTitle || !trimLink) {
      Alert.alert('Missing fields', 'Please fill in all required fields (Company, Email, Title, URL).');
      return;
    }
    if (!trimLink.startsWith('http')) {
      Alert.alert('Invalid URL', 'Destination URL must start with http:// or https://');
      return;
    }

    setSubmitting(true);
    let finalImageUrl: string | null = null;

    try {
      if (imageUri) {
        setUploading(true);
        try { finalImageUrl = await uploadToCloudinary(imageUri); } catch { /* skip on upload failure */ }
        setUploading(false);
      }

      const ref = generateRef();
      const { error } = await supabase.from('adverts').insert({
        company: trimCompany,
        contact_email: trimEmail,
        title: trimTitle,
        description: description.trim() || null,
        image_url: finalImageUrl,
        link_url: trimLink,
        duration: selectedPkg.id,
        amount_ghs: selectedPkg.priceGhs,
        payment_reference: ref,
      });

      if (error) throw error;
      setPaymentRef(ref);
      setStep('payment');
    } catch {
      Alert.alert('Error', 'Could not submit your ad. Please try again.');
    } finally {
      setSubmitting(false);
      setUploading(false);
    }
  };

  const copyRef = async () => {
    await Clipboard.setStringAsync(paymentRef);
    Alert.alert('Copied', 'Reference copied to clipboard.');
  };

  /* ── Done screen ─────────────────────────────────────────────────────────── */
  if (step === 'done') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.doneCenter}>
          <CheckCircle size={72} color={Colors.primary} />
          <Text style={styles.doneTitle}>Payment Submitted!</Text>
          <Text style={styles.doneSub}>
            We'll verify your payment within 24 hours and activate your ad upon confirmation.
            We'll email {contactEmail || 'you'} with updates.
          </Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={() => router.replace('/(tabs)')}>
            <Text style={styles.primaryBtnText}>Back to Home</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  /* ── Payment screen ──────────────────────────────────────────────────────── */
  if (step === 'payment') {
    const pkg = selectedPkg!;
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.content}>
          <TouchableOpacity style={styles.backRow} onPress={() => setStep('form')}>
            <ArrowLeft size={20} color={Colors.onSurface} />
            <Text style={styles.backText}>Edit Details</Text>
          </TouchableOpacity>

          <Text style={styles.pageTitle}>Complete Payment</Text>
          <Text style={styles.pageSub}>
            Send the exact amount below via Mobile Money, then tap "I've Sent Payment".
          </Text>

          <View style={styles.amountCard}>
            <Text style={styles.amountLabel}>AMOUNT DUE</Text>
            <Text style={styles.amountValue}>GHS {pkg.priceGhs.toLocaleString()}</Text>
            <Text style={styles.amountPackage}>{pkg.label} package · {pkg.days} days</Text>
          </View>

          <View style={styles.infoCard}>
            <Text style={styles.infoCardTitle}>Mobile Money Details</Text>
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>Network</Text>
              <Text style={styles.infoVal}>MTN Mobile Money</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>Number</Text>
              <Text style={styles.infoVal}>{MOMO_NUMBER}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>Account Name</Text>
              <Text style={styles.infoVal}>{MOMO_NAME}</Text>
            </View>
          </View>

          <View style={styles.refCard}>
            <View style={styles.refTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.refLabel}>YOUR PAYMENT REFERENCE</Text>
                <Text style={styles.refCode}>{paymentRef}</Text>
              </View>
              <TouchableOpacity style={styles.copyBtn} onPress={copyRef}>
                <Copy size={18} color={Colors.primary} />
              </TouchableOpacity>
            </View>
            <Text style={styles.refNote}>
              Include this reference in your MoMo payment memo so we can identify your payment.
            </Text>
          </View>

          <Text style={styles.disclaimer}>
            After sending, tap the button below. Your ad will be reviewed and activated within 24 hours.
          </Text>

          <TouchableOpacity style={styles.primaryBtn} onPress={() => setStep('done')}>
            <Text style={styles.primaryBtnText}>I've Sent Payment</Text>
          </TouchableOpacity>

          <View style={{ height: 40 }} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  /* ── Form screen ─────────────────────────────────────────────────────────── */
  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <TouchableOpacity style={styles.backRow} onPress={() => router.back()}>
            <ArrowLeft size={20} color={Colors.onSurface} />
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>

          <Text style={styles.pageTitle}>Advertise on Vibrant</Text>
          <Text style={styles.pageSub}>
            Reach thousands of active users across Ghana. Pick a package and fill in your ad details.
          </Text>

          {/* Packages */}
          <Text style={styles.sectionLabel}>Choose a Package</Text>
          <View style={styles.packagesGrid}>
            {AD_PACKAGES.map(pkg => {
              const active = selectedPkg?.id === pkg.id;
              return (
                <TouchableOpacity
                  key={pkg.id}
                  style={[styles.pkgCard, active && styles.pkgCardActive]}
                  onPress={() => setSelectedPkg(pkg)}
                  activeOpacity={0.8}
                >
                  {pkg.badge && (
                    <View style={[styles.pkgBadge, active && styles.pkgBadgeActive]}>
                      <Text style={[styles.pkgBadgeText, active && styles.pkgBadgeTextActive]}>
                        {pkg.badge}
                      </Text>
                    </View>
                  )}
                  <Text style={[styles.pkgDuration, active && styles.pkgTextActive]}>{pkg.label}</Text>
                  <Text style={[styles.pkgPrice, active && styles.pkgPriceActive]}>
                    GHS {pkg.priceGhs.toLocaleString()}
                  </Text>
                  <Text style={[styles.pkgDays, active && styles.pkgTextActive]}>{pkg.days} days</Text>
                  {active && <CheckCircle size={16} color={Colors.primary} style={{ marginTop: 4 }} />}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Ad form */}
          <Text style={styles.sectionLabel}>Ad Details</Text>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Company / Brand Name *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Accra Fashion House"
              placeholderTextColor={Colors.onSurfaceVariant + '80'}
              value={company}
              onChangeText={setCompany}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Contact Email *</Text>
            <TextInput
              style={styles.input}
              placeholder="you@company.com"
              placeholderTextColor={Colors.onSurfaceVariant + '80'}
              value={contactEmail}
              onChangeText={setContactEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Ad Title *</Text>
            <TextInput
              style={styles.input}
              placeholder="Short, catchy headline (max 60 chars)"
              placeholderTextColor={Colors.onSurfaceVariant + '80'}
              value={title}
              onChangeText={setTitle}
              maxLength={60}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Description</Text>
            <TextInput
              style={[styles.input, styles.textarea]}
              placeholder="Brief description of your offer (optional, max 150 chars)"
              placeholderTextColor={Colors.onSurfaceVariant + '80'}
              value={description}
              onChangeText={setDescription}
              multiline
              textAlignVertical="top"
              maxLength={150}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Destination URL *</Text>
            <TextInput
              style={styles.input}
              placeholder="https://yourwebsite.com"
              placeholderTextColor={Colors.onSurfaceVariant + '80'}
              value={linkUrl}
              onChangeText={setLinkUrl}
              keyboardType="url"
              autoCapitalize="none"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Ad Image (recommended 16:9)</Text>
            <TouchableOpacity style={styles.imagePicker} onPress={pickImage} activeOpacity={0.8}>
              {imageUri ? (
                <Image source={{ uri: imageUri }} style={styles.imagePreview} />
              ) : (
                <View style={styles.imagePlaceholder}>
                  <Upload size={28} color={Colors.onSurfaceVariant} />
                  <Text style={styles.imagePlaceholderText}>Tap to upload image</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[
              styles.primaryBtn,
              (!selectedPkg || submitting) && styles.primaryBtnDisabled,
            ]}
            onPress={handleSubmit}
            disabled={!selectedPkg || submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.primaryBtnText}>
                {selectedPkg
                  ? `Continue to Payment · GHS ${selectedPkg.priceGhs.toLocaleString()}`
                  : 'Select a Package First'}
              </Text>
            )}
          </TouchableOpacity>

          <Text style={styles.footNote}>
            By submitting, you agree to Vibrant's advertising policies. All ads are reviewed before going live.
          </Text>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.lg, gap: Spacing.md },

  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
    alignSelf: 'flex-start',
  },
  backText: { ...Typography.body, color: Colors.onSurface, fontSize: 15 },

  pageTitle: { ...Typography.headline, fontSize: 26, color: Colors.onSurface },
  pageSub: { ...Typography.body, fontSize: 14, color: Colors.onSurfaceVariant, lineHeight: 20 },
  sectionLabel: {
    ...Typography.label,
    fontSize: 11,
    letterSpacing: 1.2,
    color: Colors.onSurfaceVariant,
    marginTop: Spacing.md,
    marginBottom: 4,
  },

  /* Packages */
  packagesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  pkgCard: {
    width: '47%',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: Spacing.md,
    borderWidth: 2,
    borderColor: 'rgba(0,0,0,0.06)',
    alignItems: 'center',
    gap: 4,
    position: 'relative',
  },
  pkgCardActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary + '08',
  },
  pkgBadge: {
    position: 'absolute',
    top: -10,
    right: 10,
    backgroundColor: '#f1f5f9',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  pkgBadgeActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  pkgBadgeText: { ...Typography.label, fontSize: 10, color: Colors.onSurfaceVariant, fontWeight: '700' },
  pkgBadgeTextActive: { color: '#ffffff' },
  pkgDuration: { ...Typography.title, fontSize: 15, color: Colors.onSurface, fontWeight: '700' },
  pkgPrice: { ...Typography.headline, fontSize: 20, color: Colors.onSurface, fontWeight: '800' },
  pkgPriceActive: { color: Colors.primary },
  pkgDays: { ...Typography.label, fontSize: 12, color: Colors.onSurfaceVariant },
  pkgTextActive: { color: Colors.primary + 'cc' },

  /* Form */
  field: { gap: 6 },
  fieldLabel: { ...Typography.label, fontSize: 13, color: Colors.onSurface, fontWeight: '600' },
  input: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
    ...Typography.body,
    fontSize: 15,
    color: Colors.onSurface,
  },
  textarea: { minHeight: 90, paddingTop: 14 },
  imagePicker: {
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.08)',
    borderStyle: 'dashed',
    overflow: 'hidden',
    backgroundColor: '#ffffff',
  },
  imagePreview: { width: '100%', height: 160, resizeMode: 'cover' },
  imagePlaceholder: {
    height: 120,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  imagePlaceholderText: { ...Typography.body, fontSize: 13, color: Colors.onSurfaceVariant },

  /* Buttons */
  primaryBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 50,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  primaryBtnDisabled: { opacity: 0.4 },
  primaryBtnText: { ...Typography.body, color: '#ffffff', fontWeight: '700', fontSize: 16 },

  footNote: {
    ...Typography.label,
    fontSize: 11,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 16,
    opacity: 0.7,
  },

  /* Payment step */
  amountCard: {
    backgroundColor: Colors.primary,
    borderRadius: 24,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: 4,
  },
  amountLabel: { ...Typography.label, fontSize: 11, color: 'rgba(255,255,255,0.7)', letterSpacing: 1.2 },
  amountValue: { ...Typography.headline, fontSize: 40, color: '#ffffff', fontWeight: '800' },
  amountPackage: { ...Typography.body, fontSize: 13, color: 'rgba(255,255,255,0.8)' },

  infoCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: Spacing.lg,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  infoCardTitle: { ...Typography.title, fontSize: 15, color: Colors.onSurface, fontWeight: '700', marginBottom: 4 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  infoKey: { ...Typography.body, fontSize: 13, color: Colors.onSurfaceVariant },
  infoVal: { ...Typography.body, fontSize: 13, color: Colors.onSurface, fontWeight: '600' },

  refCard: {
    backgroundColor: '#f0f9ff',
    borderRadius: 20,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: '#bae6fd',
    gap: Spacing.sm,
  },
  refTop: { flexDirection: 'row', alignItems: 'center' },
  refLabel: { ...Typography.label, fontSize: 10, color: '#0369a1', letterSpacing: 1.2, marginBottom: 4 },
  refCode: { ...Typography.headline, fontSize: 22, color: '#0c4a6e', fontWeight: '800', letterSpacing: 2 },
  copyBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  refNote: { ...Typography.body, fontSize: 12, color: '#0369a1', lineHeight: 18 },
  disclaimer: { ...Typography.body, fontSize: 13, color: Colors.onSurfaceVariant, lineHeight: 20, textAlign: 'center' },

  /* Done step */
  doneCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    gap: Spacing.lg,
  },
  doneTitle: { ...Typography.headline, fontSize: 28, color: Colors.onSurface, textAlign: 'center' },
  doneSub: { ...Typography.body, fontSize: 15, color: Colors.onSurfaceVariant, textAlign: 'center', lineHeight: 22 },
});
