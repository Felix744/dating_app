import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity, Image, ScrollView,
  Alert, ActivityIndicator, Modal, FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, Rounding } from '../constants/theme';
import { VibrantButton } from '../components/VibrantButton';
import { useRouter } from 'expo-router';
import { ChevronLeft, Camera, Calendar, User, MapPin, Search, ChevronDown, X, Check } from 'lucide-react-native';
import Animated, { FadeInRight, FadeOutLeft, FadeInDown, Layout, ZoomIn } from 'react-native-reanimated';
import * as ImagePicker from 'expo-image-picker';
import * as SecureStore from 'expo-secure-store';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import { supabase } from '../lib/supabase';
import { uploadToCloudinary } from '../lib/cloudinary';
import { GHANA_CITIES, type GhanaCity } from '../constants/ghanaLocations';
import { PROFILE_COMPLETE_KEY } from './_layout';

const GENDERS = ['Male', 'Female', 'Non-binary', 'Other'] as const;
const INTERESTS = ['Music', 'Travel', 'Art', 'Coffee', 'Hiking', 'Cooking', 'Gaming', 'Fitness'];

export default function OnboardingScreen() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [prefilling, setPrefilling] = useState(true);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [date, setDate] = useState(new Date(2000, 0, 1));
  const [cityPickerVisible, setCityPickerVisible] = useState(false);
  const [citySearch, setCitySearch] = useState('');

  const [fullName, setFullName] = useState('');
  const [birthday, setBirthday] = useState('');
  const [gender, setGender] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [existingAvatarUrl, setExistingAvatarUrl] = useState<string | null>(null);
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [selectedCity, setSelectedCity] = useState<GhanaCity | null>(null);

  // Pre-fill existing profile data when editing
  useEffect(() => {
    const load = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const { data } = await supabase
          .from('profiles')
          .select('full_name, birthday, avatar_url, interests, location, latitude, longitude, region, gender')
          .eq('id', user.id)
          .maybeSingle();

        if (data) {
          if (data.full_name) setFullName(data.full_name);
          if (data.birthday) {
            setBirthday(data.birthday);
            setDate(new Date(data.birthday + 'T12:00:00'));
          }
          if (data.gender) setGender(data.gender);
          if (data.avatar_url) setExistingAvatarUrl(data.avatar_url);
          if (data.interests) setSelectedInterests(data.interests);
          if (data.latitude && data.longitude && data.region) {
            const city = GHANA_CITIES.find(c => c.region === data.region && data.location?.startsWith(c.name));
            if (city) setSelectedCity(city);
          }
        }
      } finally {
        setPrefilling(false);
      }
    };
    load();
  }, []);

  const handleConfirm = (selectedDate: Date) => {
    setShowDatePicker(false);
    setDate(selectedDate);
    const y = selectedDate.getFullYear();
    const m = String(selectedDate.getMonth() + 1).padStart(2, '0');
    const d = String(selectedDate.getDate()).padStart(2, '0');
    setBirthday(`${y}-${m}-${d}`);
  };

  const nextStep = async () => {
    if (step === 1) {
      if (!fullName.trim()) { Alert.alert('Required', 'Please enter your name.'); return; }
      if (!birthday) { Alert.alert('Required', 'Please select your birthday.'); return; }
      if (!gender) { Alert.alert('Required', 'Please select your gender.'); return; }
      setStep(2);
    } else if (step === 2) {
      if (!photoUri && !existingAvatarUrl) { Alert.alert('Required', 'Please upload a profile photo.'); return; }
      setStep(3);
    } else {
      await handleFinish();
    }
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 5],
      quality: 0.8,
    });
    if (!result.canceled) setPhotoUri(result.assets[0].uri);
  };

  const handleFinish = async () => {
    if (!selectedCity) { Alert.alert('Required', 'Please select your city.'); return; }
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not logged in');

      let avatarUrl = existingAvatarUrl;
      if (photoUri) {
        const uploadRes = await uploadToCloudinary(photoUri);
        avatarUrl = uploadRes.url;
      }

      const { error } = await supabase.from('profiles').upsert({
        id: user.id,
        full_name: fullName,
        birthday,
        avatar_url: avatarUrl,
        interests: selectedInterests,
        location: `${selectedCity.name}, Ghana`,
        latitude: selectedCity.latitude,
        longitude: selectedCity.longitude,
        region: selectedCity.region,
        gender,
        updated_at: new Date(),
      });

      if (error) throw error;
      await SecureStore.setItemAsync(PROFILE_COMPLETE_KEY, 'true');
      router.replace('/(tabs)');
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleInterest = (interest: string) => {
    setSelectedInterests(prev =>
      prev.includes(interest) ? prev.filter(i => i !== interest) : [...prev, interest]
    );
  };

  const filteredCities = GHANA_CITIES.filter(c =>
    c.name.toLowerCase().includes(citySearch.toLowerCase()) ||
    c.region.toLowerCase().includes(citySearch.toLowerCase())
  );

  const selectCity = (city: GhanaCity) => {
    setSelectedCity(city);
    setCityPickerVisible(false);
    setCitySearch('');
  };

  if (prefilling) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator color={Colors.primary} />
      </SafeAreaView>
    );
  }

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <Animated.View entering={FadeInRight} exiting={FadeOutLeft} style={styles.stepContainer}>
            <Animated.Text entering={FadeInDown.delay(100)} style={styles.stepTitle}>About you</Animated.Text>
            <Animated.Text entering={FadeInDown.delay(200)} style={styles.stepSubtitle}>
              Tell us a little about yourself.
            </Animated.Text>

            <Animated.View entering={FadeInDown.delay(300)} style={styles.inputGroup}>
              <View style={styles.inputWrapper}>
                <User size={20} color={Colors.onSurfaceVariant} />
                <TextInput
                  placeholder="Your full name"
                  placeholderTextColor={Colors.onSurfaceVariant + '80'}
                  style={styles.input}
                  value={fullName}
                  onChangeText={setFullName}
                />
              </View>
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(400)} style={styles.inputGroup}>
              <Text style={styles.label}>Birthday</Text>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setShowDatePicker(true)}
                style={styles.inputWrapper}
              >
                <Calendar size={20} color={Colors.onSurfaceVariant} />
                <Text style={[
                  styles.input,
                  { marginLeft: Spacing.sm, paddingVertical: 0 },
                  !birthday && { color: Colors.onSurfaceVariant + '80' },
                ]}>
                  {birthday || 'Select your birthday'}
                </Text>
              </TouchableOpacity>
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(500)} style={styles.inputGroup}>
              <Text style={styles.label}>I am a</Text>
              <View style={styles.genderRow}>
                {GENDERS.map(g => (
                  <TouchableOpacity
                    key={g}
                    style={[styles.genderChip, gender === g && styles.genderChipActive]}
                    onPress={() => setGender(g)}
                  >
                    <Text style={[styles.genderText, gender === g && styles.genderTextActive]}>{g}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </Animated.View>

            <DateTimePickerModal
              isVisible={showDatePicker}
              mode="date"
              date={date}
              onConfirm={handleConfirm}
              onCancel={() => setShowDatePicker(false)}
              maximumDate={new Date()}
            />
          </Animated.View>
        );

      case 2:
        return (
          <Animated.View entering={FadeInRight} exiting={FadeOutLeft} style={styles.stepContainer}>
            <Animated.Text entering={FadeInDown.delay(100)} style={styles.stepTitle}>Your best photo</Animated.Text>
            <Animated.Text entering={FadeInDown.delay(200)} style={styles.stepSubtitle}>
              Profiles with photos get 10× more matches.
            </Animated.Text>

            <Animated.View entering={ZoomIn.delay(300)} style={styles.photoUploadContainer}>
              <TouchableOpacity style={styles.photoUpload} onPress={pickImage}>
                {photoUri ? (
                  <Image source={{ uri: photoUri }} style={styles.selectedPhoto} />
                ) : existingAvatarUrl ? (
                  <>
                    <Image source={{ uri: existingAvatarUrl }} style={styles.selectedPhoto} />
                    <View style={styles.changePhotoOverlay}>
                      <Camera size={28} color="#ffffff" />
                      <Text style={styles.changePhotoText}>Change photo</Text>
                    </View>
                  </>
                ) : (
                  <>
                    <View style={styles.cameraIcon}>
                      <Camera size={32} color={Colors.primary} />
                    </View>
                    <Text style={styles.photoHint}>Tap to upload</Text>
                  </>
                )}
              </TouchableOpacity>
            </Animated.View>
          </Animated.View>
        );

      case 3:
        return (
          <Animated.View entering={FadeInRight} exiting={FadeOutLeft} style={styles.stepContainer}>
            <Animated.Text entering={FadeInDown.delay(100)} style={styles.stepTitle}>Your interests & city</Animated.Text>
            <Animated.Text entering={FadeInDown.delay(200)} style={styles.stepSubtitle}>
              This helps us find great matches for you.
            </Animated.Text>

            <View style={styles.interestsGrid}>
              {INTERESTS.map((item, index) => (
                <Animated.View
                  key={item}
                  entering={FadeInDown.delay(300 + index * 40)}
                  layout={Layout.springify()}
                >
                  <TouchableOpacity
                    style={[styles.interestTag, selectedInterests.includes(item) && styles.interestTagActive]}
                    onPress={() => toggleInterest(item)}
                  >
                    <Text style={[styles.interestText, selectedInterests.includes(item) && styles.interestTextActive]}>
                      {item}
                    </Text>
                  </TouchableOpacity>
                </Animated.View>
              ))}
            </View>

            <Animated.View entering={FadeInDown.delay(650)} style={styles.inputGroup}>
              <Text style={styles.label}>Your City in Ghana</Text>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setCityPickerVisible(true)}
                style={[styles.inputWrapper, selectedCity && styles.inputWrapperFilled]}
              >
                <MapPin size={20} color={selectedCity ? Colors.primary : Colors.onSurfaceVariant} />
                <Text style={[
                  styles.input,
                  { paddingVertical: 0, marginLeft: Spacing.sm },
                  !selectedCity && { color: Colors.onSurfaceVariant + '80' },
                  selectedCity && { color: Colors.onSurface },
                ]}>
                  {selectedCity ? `${selectedCity.name} · ${selectedCity.region}` : 'Select your city'}
                </Text>
                <ChevronDown size={20} color={Colors.onSurfaceVariant} />
              </TouchableOpacity>
            </Animated.View>
          </Animated.View>
        );

      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => (step > 1 ? setStep(step - 1) : router.back())}>
          <ChevronLeft size={24} color={Colors.onSurface} />
        </TouchableOpacity>
        <View style={styles.progressContainer}>
          {[1, 2, 3].map((s) => (
            <View
              key={s}
              style={[styles.progressBar, s <= step ? styles.progressBarActive : styles.progressBarInactive]}
            />
          ))}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {renderStep()}
      </ScrollView>

      <View style={styles.footer}>
        <VibrantButton
          title={loading ? 'SAVING...' : step === 3 ? 'FINISH' : 'CONTINUE'}
          onPress={nextStep}
          disabled={loading}
        />
      </View>

      {/* City Picker Modal */}
      <Modal
        visible={cityPickerVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setCityPickerVisible(false)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Select Your City</Text>
            <TouchableOpacity onPress={() => { setCityPickerVisible(false); setCitySearch(''); }}>
              <X size={24} color={Colors.onSurface} />
            </TouchableOpacity>
          </View>

          <View style={styles.modalSearchBar}>
            <Search size={18} color={Colors.onSurfaceVariant} />
            <TextInput
              placeholder="Search cities or regions..."
              placeholderTextColor={Colors.onSurfaceVariant + '80'}
              style={styles.modalSearchInput}
              value={citySearch}
              onChangeText={setCitySearch}
              autoFocus
            />
            {citySearch.length > 0 && (
              <TouchableOpacity onPress={() => setCitySearch('')}>
                <X size={16} color={Colors.onSurfaceVariant} />
              </TouchableOpacity>
            )}
          </View>

          <FlatList
            data={filteredCities}
            keyExtractor={item => item.name}
            renderItem={({ item }) => {
              const isSelected = selectedCity?.name === item.name;
              return (
                <TouchableOpacity
                  style={[styles.cityRow, isSelected && styles.cityRowSelected]}
                  onPress={() => selectCity(item)}
                  activeOpacity={0.7}
                >
                  <View style={styles.cityRowLeft}>
                    <MapPin size={16} color={isSelected ? Colors.primary : Colors.onSurfaceVariant} />
                    <View style={styles.cityTextGroup}>
                      <Text style={[styles.cityName, isSelected && styles.cityNameSelected]}>{item.name}</Text>
                      <Text style={styles.cityRegion}>{item.region} Region</Text>
                    </View>
                  </View>
                  {isSelected && <Check size={18} color={Colors.primary} />}
                </TouchableOpacity>
              );
            }}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            contentContainerStyle={{ paddingBottom: 40 }}
          />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff' },
  header: { flexDirection: 'row', alignItems: 'center', padding: Spacing.lg },
  progressContainer: { flex: 1, flexDirection: 'row', gap: 8, marginLeft: Spacing.xl },
  progressBar: { flex: 1, height: 4, borderRadius: 2 },
  progressBarActive: { backgroundColor: Colors.primary },
  progressBarInactive: { backgroundColor: 'rgba(0,0,0,0.05)' },
  content: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.lg, paddingBottom: Spacing.xl },
  stepContainer: { width: '100%' },
  stepTitle: { ...Typography.headline, fontSize: 28, color: Colors.onSurface },
  stepSubtitle: { ...Typography.body, color: Colors.onSurfaceVariant, marginTop: 8, marginBottom: Spacing.xl },
  inputGroup: { marginBottom: Spacing.lg },
  label: { ...Typography.label, color: Colors.onSurface, marginBottom: 10, fontWeight: '700' },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderRadius: Rounding.lg,
    paddingHorizontal: Spacing.md,
    height: 56,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  inputWrapperFilled: { borderColor: Colors.primary + '40', backgroundColor: Colors.primary + '08' },
  input: { flex: 1, ...Typography.body, marginLeft: Spacing.sm, color: Colors.onSurface },
  genderRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  genderChip: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Rounding.full,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  genderChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  genderText: { ...Typography.body, fontSize: 14, color: Colors.onSurface, fontWeight: '600' },
  genderTextActive: { color: '#ffffff' },
  photoUploadContainer: { width: '100%', alignItems: 'center' },
  photoUpload: {
    width: '100%',
    height: 400,
    backgroundColor: Colors.background,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: 'rgba(0,0,0,0.05)',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  selectedPhoto: { width: '100%', height: '100%', resizeMode: 'cover' },
  changePhotoOverlay: {
    ...StyleSheet.absoluteFillObject as any,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  changePhotoText: { color: '#ffffff', fontWeight: '700', fontSize: 15 },
  cameraIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  photoHint: { ...Typography.body, color: Colors.onSurfaceVariant, fontWeight: '600' },
  interestsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: Spacing.xl },
  interestTag: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: Rounding.full,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  interestTagActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  interestText: { ...Typography.body, fontSize: 14, color: Colors.onSurface, fontWeight: '600' },
  interestTextActive: { color: '#ffffff' },
  footer: { padding: Spacing.xl, backgroundColor: '#ffffff' },

  // Modal
  modalContainer: { flex: 1, backgroundColor: '#ffffff' },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  modalTitle: { ...Typography.title, fontSize: 20, color: Colors.onSurface },
  modalSearchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: Spacing.lg,
    marginVertical: Spacing.md,
    backgroundColor: Colors.background,
    borderRadius: Rounding.lg,
    paddingHorizontal: Spacing.md,
    height: 48,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  modalSearchInput: { flex: 1, ...Typography.body, fontSize: 15, color: Colors.onSurface, marginLeft: Spacing.sm },
  cityRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  cityRowSelected: { backgroundColor: Colors.primary + '08' },
  cityRowLeft: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  cityTextGroup: { gap: 2 },
  cityName: { ...Typography.body, fontSize: 16, color: Colors.onSurface },
  cityNameSelected: { color: Colors.primary, fontFamily: 'Inter_600SemiBold' },
  cityRegion: { ...Typography.label, fontSize: 12, color: Colors.onSurfaceVariant },
  separator: { height: 1, backgroundColor: 'rgba(0,0,0,0.04)', marginLeft: Spacing.lg + 16 + Spacing.md },
});
