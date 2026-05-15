import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, Rounding } from '../constants/theme';
import { X, MapPin } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { VibrantButton } from '../components/VibrantButton';
import { supabase } from '../lib/supabase';
import { GHANA_CITIES } from '../constants/ghanaLocations';

const INTERESTS = ['Travel', 'Art', 'Coffee', 'Music', 'Sports', 'Cooking', 'Gaming', 'Fitness'];
const GENDER_OPTIONS = ['Women', 'Men', 'Everyone'];
const AGE_MIN_OPTIONS = [18, 20, 22, 25, 28, 30, 35];
const AGE_MAX_OPTIONS = [22, 25, 28, 30, 35, 40, 45, 50];

// Unique Ghana regions for the region picker
const GHANA_REGIONS = [...new Set(GHANA_CITIES.map(c => c.region))].sort();

export type FilterPreferences = {
  ageMin: number;
  ageMax: number;
  interestedIn: string;
  interests: string[];
  region: string | null; // null = use own region
};

export const DEFAULT_PREFS: FilterPreferences = {
  ageMin: 18,
  ageMax: 50,
  interestedIn: 'Everyone',
  interests: [],
  region: null,
};

export default function FiltersScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [myRegion, setMyRegion] = useState<string | null>(null);

  const [ageMin, setAgeMin] = useState(DEFAULT_PREFS.ageMin);
  const [ageMax, setAgeMax] = useState(DEFAULT_PREFS.ageMax);
  const [interestedIn, setInterestedIn] = useState(DEFAULT_PREFS.interestedIn);
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [region, setRegion] = useState<string | null>(null);
  const [showRegionPicker, setShowRegionPicker] = useState(false);

  useEffect(() => {
    loadPreferences();
  }, []);

  const loadPreferences = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from('profiles')
        .select('preferences, region')
        .eq('id', user.id)
        .single();

      if (data?.region) setMyRegion(data.region);

      const prefs: FilterPreferences = { ...DEFAULT_PREFS, ...(data?.preferences || {}) };
      setAgeMin(prefs.ageMin);
      setAgeMax(prefs.ageMax);
      setInterestedIn(prefs.interestedIn);
      setSelectedInterests(prefs.interests ?? []);
      setRegion(prefs.region ?? null);
    } catch {
      // use defaults
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async () => {
    if (ageMin >= ageMax) {
      Alert.alert('Invalid Range', 'Minimum age must be less than maximum age.');
      return;
    }
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const prefs: FilterPreferences = { ageMin, ageMax, interestedIn, interests: selectedInterests, region };

      const { error } = await supabase
        .from('profiles')
        .update({ preferences: prefs })
        .eq('id', user.id);

      if (error) throw error;
      router.back();
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setAgeMin(DEFAULT_PREFS.ageMin);
    setAgeMax(DEFAULT_PREFS.ageMax);
    setInterestedIn(DEFAULT_PREFS.interestedIn);
    setSelectedInterests([]);
    setRegion(null);
  };

  const toggleInterest = (interest: string) => {
    setSelectedInterests(prev =>
      prev.includes(interest) ? prev.filter(i => i !== interest) : [...prev, interest]
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator color={Colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <X size={24} color={Colors.onSurface} />
        </TouchableOpacity>
        <Text style={styles.title}>Discovery Filters</Text>
        <TouchableOpacity onPress={handleReset}>
          <Text style={styles.resetText}>Reset</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Region */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Show people from</Text>
          <TouchableOpacity
            style={[styles.regionBtn, region && styles.regionBtnActive]}
            onPress={() => setShowRegionPicker(!showRegionPicker)}
            activeOpacity={0.7}
          >
            <MapPin size={16} color={region ? Colors.primary : Colors.onSurfaceVariant} />
            <Text style={[styles.regionBtnText, region && styles.regionBtnTextActive]}>
              {region ?? (myRegion ? `My region (${myRegion})` : 'My region')}
            </Text>
            {region && (
              <TouchableOpacity onPress={() => { setRegion(null); setShowRegionPicker(false); }}>
                <X size={14} color={Colors.primary} />
              </TouchableOpacity>
            )}
          </TouchableOpacity>

          {showRegionPicker && (
            <View style={styles.regionList}>
              {GHANA_REGIONS.map(r => (
                <TouchableOpacity
                  key={r}
                  style={[styles.regionOption, region === r && styles.regionOptionActive]}
                  onPress={() => { setRegion(r); setShowRegionPicker(false); }}
                >
                  <Text style={[styles.regionOptionText, region === r && styles.regionOptionTextActive]}>
                    {r}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Age Range */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Age Range</Text>
            <Text style={styles.sectionValue}>{ageMin} – {ageMax}</Text>
          </View>

          <Text style={styles.subLabel}>Minimum age</Text>
          <View style={styles.chipRow}>
            {AGE_MIN_OPTIONS.map(age => (
              <TouchableOpacity
                key={`min-${age}`}
                style={[styles.ageChip, ageMin === age && styles.ageChipActive]}
                onPress={() => { if (age < ageMax) setAgeMin(age); }}
              >
                <Text style={[styles.ageChipText, ageMin === age && styles.ageChipTextActive]}>{age}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.subLabel, { marginTop: Spacing.md }]}>Maximum age</Text>
          <View style={styles.chipRow}>
            {AGE_MAX_OPTIONS.map(age => (
              <TouchableOpacity
                key={`max-${age}`}
                style={[styles.ageChip, ageMax === age && styles.ageChipActive]}
                onPress={() => { if (age > ageMin) setAgeMax(age); }}
              >
                <Text style={[styles.ageChipText, ageMax === age && styles.ageChipTextActive]}>{age}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Interested In */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Interested in</Text>
          <View style={styles.optionsRow}>
            {GENDER_OPTIONS.map(option => (
              <TouchableOpacity
                key={option}
                style={[styles.option, interestedIn === option && styles.optionActive]}
                onPress={() => setInterestedIn(option)}
              >
                <Text style={[styles.optionText, interestedIn === option && styles.optionTextActive]}>
                  {option}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Interests */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Interests</Text>
          <Text style={styles.sectionSubtitle}>Show people who share your interests</Text>
          <View style={styles.interestsGrid}>
            {INTERESTS.map(interest => (
              <TouchableOpacity
                key={interest}
                style={[styles.interestTag, selectedInterests.includes(interest) && styles.interestActive]}
                onPress={() => toggleInterest(interest)}
              >
                <Text style={[styles.interestText, selectedInterests.includes(interest) && styles.interestTextActive]}>
                  {interest}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <VibrantButton title={saving ? 'SAVING...' : 'APPLY FILTERS'} onPress={handleApply} disabled={saving} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: Spacing.lg },
  backBtn: { padding: Spacing.xs },
  title: { ...Typography.headline, fontSize: 20 },
  resetText: { ...Typography.body, color: Colors.primary, fontWeight: '700' },
  content: { padding: Spacing.lg, paddingBottom: Spacing.xxl },
  section: { marginBottom: Spacing.xl },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md },
  sectionTitle: { ...Typography.title, fontSize: 18, color: Colors.onSurface, marginBottom: Spacing.md },
  sectionSubtitle: { ...Typography.body, fontSize: 13, color: Colors.onSurfaceVariant, marginTop: -Spacing.sm, marginBottom: Spacing.md },
  sectionValue: { ...Typography.body, color: Colors.primary, fontWeight: '700' },
  subLabel: { ...Typography.label, color: Colors.onSurfaceVariant, marginBottom: Spacing.sm },

  // Region picker
  regionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: '#ffffff',
    borderRadius: Rounding.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  regionBtnActive: { borderColor: Colors.primary + '50', backgroundColor: Colors.primary + '08' },
  regionBtnText: { flex: 1, ...Typography.body, fontSize: 15, color: Colors.onSurfaceVariant },
  regionBtnTextActive: { color: Colors.primary },
  regionList: {
    marginTop: Spacing.sm,
    backgroundColor: '#ffffff',
    borderRadius: Rounding.lg,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    overflow: 'hidden',
  },
  regionOption: { paddingHorizontal: Spacing.md, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.04)' },
  regionOptionActive: { backgroundColor: Colors.primary + '10' },
  regionOptionText: { ...Typography.body, fontSize: 15, color: Colors.onSurface },
  regionOptionTextActive: { color: Colors.primary, fontFamily: 'Inter_600SemiBold' },

  // Age chips
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  ageChip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: Rounding.full,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  ageChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  ageChipText: { ...Typography.label, color: Colors.onSurfaceVariant, fontSize: 13 },
  ageChipTextActive: { color: '#ffffff', fontWeight: '700' },

  // Gender options
  optionsRow: { flexDirection: 'row', gap: Spacing.sm },
  option: {
    flex: 1,
    height: 48,
    borderRadius: Rounding.md,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  optionActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  optionText: { ...Typography.body, fontWeight: '600', color: Colors.onSurface },
  optionTextActive: { color: '#ffffff' },

  // Interests
  interestsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  interestTag: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Rounding.full,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  interestActive: { backgroundColor: Colors.primary + '15', borderColor: Colors.primary },
  interestText: { ...Typography.label, color: Colors.onSurfaceVariant, fontSize: 14 },
  interestTextActive: { color: Colors.primary, fontWeight: '700' },

  footer: { padding: Spacing.lg, backgroundColor: '#ffffff', borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.05)' },
});
