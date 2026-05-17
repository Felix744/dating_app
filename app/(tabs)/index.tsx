import React, { useState, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, Image, TouchableOpacity,
  Dimensions, StatusBar, ActivityIndicator, Platform,
  TextInput, FlatList, Keyboard, Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing } from '../../constants/theme';
import { SoftCard } from '../../components/SoftCard';
import { Search, SlidersHorizontal, Heart, CheckCircle2, X, Star, MapPin, ArrowLeft, ExternalLink } from 'lucide-react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import Animated, { FadeInDown, FadeOutDown, FadeIn, FadeOut } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { supabase } from '../../lib/supabase';
import { sendMatchNotification } from '../../lib/notifications';
import { rankProfiles, computeEloGain, type RankingContext } from '../../lib/ranking';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { GHANA_MAP_REGION } from '../../constants/ghanaLocations';
import type { FilterPreferences } from '../filters';

const { height } = Dimensions.get('window');

const AD_EVERY_N_SWIPES = 5;

type Advert = {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  link_url: string;
  company: string;
};

type Profile = {
  id: string;
  full_name: string;
  birthday: string;
  avatar_url: string;
  interests: string[];
  location: string;
  latitude: number | null;
  longitude: number | null;
  region: string | null;
  gender: string | null;
  last_seen: string | null;
  elo_score: number | null;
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

export default function DiscoveryScreen() {
  const [viewMode, setViewMode] = useState<'map' | 'feed'>('map');
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [myName, setMyName] = useState('');
  const [myRegion, setMyRegion] = useState<string | null>(null);
  const [myLat, setMyLat] = useState<number | null>(null);
  const [myLon, setMyLon] = useState<number | null>(null);
  const [myInterests, setMyInterests] = useState<string[]>([]);
  const [myElo, setMyElo] = useState(1200);
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());

  // Ads
  const [ads, setAds] = useState<Advert[]>([]);
  const [showingAd, setShowingAd] = useState(false);
  const [currentAdIdx, setCurrentAdIdx] = useState(0);
  const [swipesSinceAd, setSwipesSinceAd] = useState(0);

  // Search
  const [searchActive, setSearchActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Profile[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const searchInputRef = useRef<TextInput>(null);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const mapRef = useRef<MapView>(null);
  const router = useRouter();

  useFocusEffect(
    useCallback(() => {
      loadProfiles();
      return () => {
        // Reset search when leaving the screen
        setSearchActive(false);
        setSearchQuery('');
      };
    }, [])
  );

  const loadProfiles = async () => {
    setLoading(true);
    setSelectedProfile(null);
    setLikedIds(new Set());
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);

      // Load current user's region, name, coordinates, interests + preferences
      const { data: myProfile } = await supabase
        .from('profiles')
        .select('region, preferences, full_name, latitude, longitude, interests, elo_score')
        .eq('id', user.id)
        .single();

      if (myProfile?.full_name) setMyName(myProfile.full_name);

      const prefs: FilterPreferences = { ageMin: 18, ageMax: 50, interestedIn: 'Everyone', interests: [], region: null, ...(myProfile?.preferences || {}) };
      const activeRegion = prefs.region ?? myProfile?.region ?? null;
      setMyRegion(myProfile?.region ?? null);

      // Store my ranking context in state (used later by performLike for Elo)
      // and as local vars (state is async; local vars are usable immediately below)
      const latLocal       = (myProfile?.latitude  as number | null) ?? null;
      const lonLocal       = (myProfile?.longitude as number | null) ?? null;
      const interestsLocal = (myProfile?.interests as string[] | null) ?? [];
      const eloLocal       = (myProfile?.elo_score as number | null) ?? 1200;
      setMyLat(latLocal);
      setMyLon(lonLocal);
      setMyInterests(interestsLocal);
      setMyElo(eloLocal);

      // Load already-liked IDs and blocked IDs in parallel
      const [likedData, blockedData, blockedByData] = await Promise.all([
        supabase.from('likes').select('liked_id').eq('liker_id', user.id),
        supabase.from('blocks').select('blocked_id').eq('blocker_id', user.id),
        supabase.from('blocks').select('blocker_id').eq('blocked_id', user.id),
      ]);

      const likedSet = new Set<string>(likedData.data?.map(l => l.liked_id) ?? []);
      setLikedIds(likedSet);

      const excludeIds = new Set<string>([
        ...likedSet,
        ...(blockedData.data?.map(b => b.blocked_id) ?? []),
        ...(blockedByData.data?.map(b => b.blocker_id) ?? []),
      ]);

      // Build filtered query
      let query = supabase
        .from('profiles')
        .select('id, full_name, birthday, avatar_url, interests, location, latitude, longitude, region, gender, last_seen, elo_score')
        .neq('id', user.id);

      // Region filter — only show profiles in the same region
      if (activeRegion) {
        query = query.eq('region', activeRegion);
      }

      // Age filter
      const today = new Date();
      const oldestBirthdate = new Date(today.getFullYear() - prefs.ageMax, today.getMonth(), today.getDate());
      const youngestBirthdate = new Date(today.getFullYear() - prefs.ageMin, today.getMonth(), today.getDate());
      query = query
        .gte('birthday', oldestBirthdate.toISOString().split('T')[0])
        .lte('birthday', youngestBirthdate.toISOString().split('T')[0]);

      // Gender filter
      if (prefs.interestedIn !== 'Everyone') {
        const genderMap: Record<string, string> = { Women: 'Female', Men: 'Male' };
        const targetGender = genderMap[prefs.interestedIn];
        if (targetGender) query = query.eq('gender', targetGender);
      }

      // Exclude liked + blocked profiles
      if (excludeIds.size > 0) {
        query = query.not('id', 'in', `(${[...excludeIds].join(',')})`);
      }

      const [profilesRes, adsRes] = await Promise.all([
        query,
        supabase
          .from('adverts')
          .select('id, title, description, image_url, link_url, company')
          .eq('status', 'active')
          .eq('payment_status', 'confirmed')
          .gt('expires_at', new Date().toISOString()),
      ]);

      const rankCtx: RankingContext = {
        myInterests: interestsLocal,
        myLat:       latLocal,
        myLon:       lonLocal,
        myElo:       eloLocal,
      };
      setProfiles(rankProfiles(profilesRes.data ?? [], rankCtx));
      setAds(adsRes.data ?? []);
      setCurrentIndex(0);
      setSwipesSinceAd(0);
      setShowingAd(false);
      setCurrentAdIdx(0);
    } catch {
      setProfiles([]);
    } finally {
      setLoading(false);
    }
  };

  // ─── Search ────────────────────────────────────────────────────────────────
  const activateSearch = () => {
    setSearchActive(true);
    setSearchResults([]);
    setTimeout(() => searchInputRef.current?.focus(), 150);
  };

  const deactivateSearch = () => {
    Keyboard.dismiss();
    setSearchActive(false);
    setSearchQuery('');
    setSearchResults([]);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
  };

  const handleSearchChange = (text: string) => {
    setSearchQuery(text);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);

    if (text.trim().length < 2) {
      setSearchResults([]);
      return;
    }

    searchDebounceRef.current = setTimeout(async () => {
      if (!userId) return;
      setSearchLoading(true);
      try {
        let query = supabase
          .from('profiles')
          .select('id, full_name, birthday, avatar_url, location, latitude, longitude, region, gender, interests, last_seen, elo_score')
          .neq('id', userId)
          .ilike('full_name', `%${text.trim()}%`)
          .limit(25);

        // Scope search to user's region
        if (myRegion) query = query.eq('region', myRegion);

        const { data } = await query;
        setSearchResults(data ?? []);
      } finally {
        setSearchLoading(false);
      }
    }, 300);
  };

  // ─── Like / Skip logic ────────────────────────────────────────────────────
  const performLike = async (profile: Profile) => {
    if (!userId) return;

    // Optimistically mark as liked
    setLikedIds(prev => new Set(prev).add(profile.id));
    setProfiles(prev => prev.filter(p => p.id !== profile.id));
    setSelectedProfile(null);

    try {
      const { error } = await supabase
        .from('likes')
        .insert({ liker_id: userId, liked_id: profile.id });

      // Ignore duplicate-like errors (unique constraint violation)
      if (error && !error.message.includes('duplicate')) throw error;

      // Update Elo for the liked profile (fire-and-forget — non-blocking)
      const gain = computeEloGain(myElo, profile.elo_score ?? 1200);
      if (gain > 0) {
        supabase
          .from('profiles')
          .update({ elo_score: (profile.elo_score ?? 1200) + gain })
          .eq('id', profile.id)
          .then(() => {});
      }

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

        // Notify the matched user
        const { data: matchedProfile } = await supabase
          .from('profiles')
          .select('push_token')
          .eq('id', profile.id)
          .maybeSingle();

        if (matchedProfile?.push_token && match?.id) {
          sendMatchNotification(matchedProfile.push_token, myName || 'Someone', match.id);
        }

        router.push({
          pathname: '/match',
          params: { matchId: match?.id ?? '', matchedName: profile.full_name, matchedAvatar: profile.avatar_url },
        });
      }
    } catch {}
  };

  const performSkip = (profile: Profile) => {
    setProfiles(prev => prev.filter(p => p.id !== profile.id));
    setSelectedProfile(null);
  };

  // Feed-specific: don't remove from profiles array (just advance index)
  const feedProfile = profiles.filter(p => !likedIds.has(p.id))[currentIndex] ?? null;

  const advanceSwipe = () => {
    const next = swipesSinceAd + 1;
    if (ads.length > 0 && next >= AD_EVERY_N_SWIPES) {
      setShowingAd(true);
      setSwipesSinceAd(0);
    } else {
      setSwipesSinceAd(next);
      setCurrentIndex(i => i + 1);
    }
  };

  const advanceFromAd = () => {
    setShowingAd(false);
    setCurrentAdIdx(i => (i + 1) % Math.max(1, ads.length));
    setCurrentIndex(i => i + 1);
  };

  const handleFeedLike = async () => {
    if (!feedProfile) return;
    advanceSwipe();
    await performLike(feedProfile);
  };

  const handleFeedSkip = () => {
    if (!feedProfile) return;
    advanceSwipe();
  };

  // Map: only profiles with coordinates that haven't been liked/skipped
  const mappableProfiles = profiles.filter(p => p.latitude && p.longitude);

  // ─── Map view ─────────────────────────────────────────────────────────────
  const renderMapView = () => {
    if (loading) {
      return <View style={styles.centered}><ActivityIndicator size="large" color={Colors.primary} /></View>;
    }

    return (
      <View style={styles.fullScreen}>
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFillObject}
          provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
          initialRegion={GHANA_MAP_REGION}
          showsUserLocation={false}
          showsMyLocationButton={false}
          showsCompass={false}
          toolbarEnabled={false}
          onPress={() => setSelectedProfile(null)}
        >
          {mappableProfiles.map(profile => {
            const isSelected = selectedProfile?.id === profile.id;
            return (
              <Marker
                key={profile.id}
                coordinate={{ latitude: profile.latitude!, longitude: profile.longitude! }}
                onPress={() => setSelectedProfile(profile)}
                anchor={{ x: 0.5, y: 1 }}
              >
                <View style={styles.markerWrapper}>
                  <View style={[styles.markerBubble, isSelected && styles.markerBubbleActive]}>
                    {profile.avatar_url
                      ? <Image source={{ uri: profile.avatar_url }} style={styles.markerAvatar} />
                      : <View style={[styles.markerAvatar, styles.markerAvatarFallback]} />}
                  </View>
                  <View style={[styles.markerTip, isSelected && styles.markerTipActive]} />
                </View>
              </Marker>
            );
          })}
        </MapView>

        {/* Stats badge */}
        <View style={styles.mapStatsBadge}>
          <MapPin size={12} color={Colors.primary} />
          <Text style={styles.mapStatsText}>
            {mappableProfiles.length} {mappableProfiles.length === 1 ? 'person' : 'people'} in {myRegion ?? 'your region'}
          </Text>
        </View>

        {/* Selected profile card */}
        {selectedProfile ? (
          <Animated.View entering={FadeInDown.springify()} exiting={FadeOutDown} style={styles.bottomCardContainer}>
            <SoftCard style={styles.profileCard} variant="flat">
              <View style={styles.cardBody}>
                {selectedProfile.avatar_url
                  ? <Image source={{ uri: selectedProfile.avatar_url }} style={styles.cardAvatar} />
                  : <View style={[styles.cardAvatar, { backgroundColor: Colors.primary + '20' }]} />}
                <View style={styles.cardInfo}>
                  <View style={styles.cardNameRow}>
                    <Text style={styles.cardName} numberOfLines={1}>
                      {selectedProfile.full_name}
                      {getAge(selectedProfile.birthday) ? `, ${getAge(selectedProfile.birthday)}` : ''}
                    </Text>
                    <CheckCircle2 size={16} color={Colors.primary} />
                  </View>
                  <Text style={styles.cardLocation} numberOfLines={1}>
                    {selectedProfile.location?.toUpperCase() ?? 'GHANA'}
                  </Text>
                  {selectedProfile.interests?.length > 0 && (
                    <Text style={styles.cardInterests} numberOfLines={1}>
                      {selectedProfile.interests.slice(0, 3).join(' · ')}
                    </Text>
                  )}
                </View>
                <View style={styles.cardActions}>
                  <TouchableOpacity style={styles.skipBtn} onPress={() => performSkip(selectedProfile)}>
                    <X size={20} color={Colors.onSurfaceVariant} />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.likeBtn} onPress={() => performLike(selectedProfile)}>
                    <Heart size={22} color="#ffffff" fill="#ffffff" />
                  </TouchableOpacity>
                </View>
              </View>
              <TouchableOpacity
                style={styles.viewProfileLink}
                onPress={() => router.push(`/profile/${selectedProfile.id}`)}
              >
                <Text style={styles.viewProfileText}>VIEW FULL PROFILE</Text>
              </TouchableOpacity>
            </SoftCard>
          </Animated.View>
        ) : mappableProfiles.length === 0 ? (
          <View style={styles.bottomCardContainer}>
            <SoftCard style={[styles.profileCard, styles.emptyCard]} variant="flat">
              <Text style={styles.emptyMapTitle}>
                {profiles.length === 0
                  ? `No profiles in ${myRegion ?? 'your region'} yet`
                  : `${profiles.length} profile${profiles.length > 1 ? 's' : ''} found — no map pins yet`}
              </Text>
              <TouchableOpacity style={styles.refreshBtn} onPress={loadProfiles}>
                <Text style={styles.refreshBtnText}>Refresh</Text>
              </TouchableOpacity>
            </SoftCard>
          </View>
        ) : null}
      </View>
    );
  };

  // ─── Ad card ──────────────────────────────────────────────────────────────
  const renderAdCard = (ad: Advert) => (
    <View style={styles.feedContainer}>
      {ad.image_url
        ? <Image source={{ uri: ad.image_url }} style={StyleSheet.absoluteFillObject} resizeMode="cover" />
        : <View style={[StyleSheet.absoluteFillObject, { backgroundColor: '#1a0f2e' }]} />}
      <LinearGradient
        colors={['rgba(0,0,0,0.15)', 'rgba(0,0,0,0.35)', 'rgba(0,0,0,0.9)']}
        style={styles.feedGradient}
      />
      <SafeAreaView style={styles.feedOverlay}>
        <View style={styles.feedTop}>
          <View style={styles.sponsoredBadge}>
            <Text style={styles.sponsoredText}>SPONSORED</Text>
          </View>
        </View>
        <View style={styles.feedBottom}>
          <Text style={styles.adCompanyText}>{ad.company}</Text>
          <Text style={styles.adTitleText}>{ad.title}</Text>
          {ad.description ? (
            <Text style={styles.adDescText}>{ad.description}</Text>
          ) : null}
          <View style={styles.adButtonRow}>
            <TouchableOpacity
              style={styles.adVisitBtn}
              onPress={() => Linking.openURL(ad.link_url).catch(() => {})}
            >
              <Text style={styles.adVisitText}>Visit Website</Text>
              <ExternalLink size={15} color="#ffffff" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.adSkipBtn} onPress={advanceFromAd}>
              <Text style={styles.adSkipText}>Skip</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );

  // ─── Feed view ────────────────────────────────────────────────────────────
  const renderFeedView = () => {
    if (loading) {
      return <View style={[styles.feedContainer, styles.centered]}><ActivityIndicator size="large" color="#fff" /></View>;
    }

    if (showingAd && ads.length > 0) {
      return renderAdCard(ads[currentAdIdx % ads.length]);
    }

    if (!feedProfile) {
      return (
        <View style={[styles.feedContainer, styles.centered]}>
          <Text style={{ ...Typography.title, color: '#fff', textAlign: 'center' }}>
            You've seen everyone in {myRegion ?? 'your region'}!
          </Text>
          <TouchableOpacity
            onPress={loadProfiles}
            style={{ marginTop: 16, paddingHorizontal: 24, paddingVertical: 12, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 24 }}
          >
            <Text style={{ color: '#fff', fontWeight: '700' }}>Refresh</Text>
          </TouchableOpacity>
        </View>
      );
    }

    const age = getAge(feedProfile.birthday);

    return (
      <View style={styles.feedContainer}>
        {feedProfile.avatar_url
          ? <Image source={{ uri: feedProfile.avatar_url }} style={StyleSheet.absoluteFillObject} />
          : <View style={[StyleSheet.absoluteFillObject, { backgroundColor: Colors.primary + '30' }]} />}
        <LinearGradient
          colors={['transparent', 'rgba(0,0,0,0.2)', 'rgba(0,0,0,0.85)']}
          style={styles.feedGradient}
        />

        <SafeAreaView style={styles.feedOverlay}>
          <View style={styles.feedTop}>
            <View style={styles.storyDashes}>
              {profiles.slice(currentIndex, currentIndex + 5).map((_, i) => (
                <View key={i} style={[styles.dash, i === 0 ? styles.activeDash : styles.inactiveDash]} />
              ))}
            </View>
            <View style={styles.feedBadgeRow}>
              <View style={styles.recentlyActiveBadge}>
                <View style={styles.greenDot} />
                <Text style={styles.badgeText}>Recently Active</Text>
              </View>
            </View>
          </View>

          <View style={styles.feedBottom}>
            <View style={styles.feedActions}>
              <TouchableOpacity style={styles.feedCircleBtn} onPress={handleFeedSkip}>
                <X size={32} color="#2a313d" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.feedCircleBtn} onPress={handleFeedLike}>
                <Star size={32} color="#FFD700" fill="#FFD700" />
              </TouchableOpacity>
              <TouchableOpacity style={[styles.feedCircleBtn, { backgroundColor: Colors.primary }]} onPress={handleFeedLike}>
                <Heart size={32} color="#ffffff" fill="#ffffff" />
              </TouchableOpacity>
            </View>

            <View style={styles.feedInfo}>
              <View style={styles.feedNameRow}>
                <Text style={styles.feedNameText}>{feedProfile.full_name}{age ? `, ${age}` : ''}</Text>
                <CheckCircle2 size={22} color="#3897f0" fill="#ffffff" />
              </View>
              <Text style={styles.feedBioText}>
                {feedProfile.interests?.join(' • ') || feedProfile.location || ''}
              </Text>
              <TouchableOpacity
                style={styles.feedViewProfileBtn}
                onPress={() => router.push(`/profile/${feedProfile.id}`)}
              >
                <Text style={styles.feedViewProfileText}>VIEW PROFILE</Text>
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </View>
    );
  };

  // ─── Search overlay ───────────────────────────────────────────────────────
  const renderSearchOverlay = () => (
    <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.searchOverlay}>
      {searchLoading ? (
        <View style={styles.searchCenter}>
          <ActivityIndicator color={Colors.primary} />
        </View>
      ) : searchQuery.length < 2 ? (
        <View style={styles.searchCenter}>
          <Search size={40} color={Colors.onSurfaceVariant + '40'} />
          <Text style={styles.searchHintText}>
            Search by name in {myRegion ?? 'your region'}
          </Text>
        </View>
      ) : searchResults.length === 0 ? (
        <View style={styles.searchCenter}>
          <Text style={styles.searchHintText}>No one found for "{searchQuery}"</Text>
        </View>
      ) : (
        <FlatList
          data={searchResults}
          keyExtractor={item => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.searchResultsList}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.searchResultRow}
              onPress={() => {
                deactivateSearch();
                router.push(`/profile/${item.id}`);
              }}
              activeOpacity={0.7}
            >
              {item.avatar_url
                ? <Image source={{ uri: item.avatar_url }} style={styles.searchResultAvatar} />
                : <View style={[styles.searchResultAvatar, { backgroundColor: Colors.primary + '20' }]} />}
              <View style={styles.searchResultInfo}>
                <Text style={styles.searchResultName}>
                  {item.full_name}{getAge(item.birthday) ? `, ${getAge(item.birthday)}` : ''}
                </Text>
                <Text style={styles.searchResultLocation}>{item.location}</Text>
              </View>
              <Heart size={18} color={Colors.primary} />
            </TouchableOpacity>
          )}
          ItemSeparatorComponent={() => <View style={styles.searchResultDivider} />}
        />
      )}
    </Animated.View>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle={viewMode === 'feed' && !searchActive ? 'light-content' : 'dark-content'} />
      {viewMode === 'map' ? renderMapView() : renderFeedView()}

      {/* Persistent header */}
      <SafeAreaView style={styles.headerOverlay}>
        <View style={styles.header}>
          {searchActive ? (
            // Search bar replaces the header controls
            <>
              <TouchableOpacity style={styles.iconButton} onPress={deactivateSearch}>
                <ArrowLeft size={20} color={Colors.onSurface} />
              </TouchableOpacity>
              <View style={styles.searchInputWrapper}>
                <Search size={16} color={Colors.onSurfaceVariant} />
                <TextInput
                  ref={searchInputRef}
                  style={styles.searchInput}
                  placeholder={`Search in ${myRegion ?? 'your region'}...`}
                  placeholderTextColor={Colors.onSurfaceVariant + '80'}
                  value={searchQuery}
                  onChangeText={handleSearchChange}
                  returnKeyType="search"
                  autoCorrect={false}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => { setSearchQuery(''); setSearchResults([]); }}>
                    <X size={16} color={Colors.onSurfaceVariant} />
                  </TouchableOpacity>
                )}
              </View>
            </>
          ) : (
            // Normal header
            <>
              <TouchableOpacity style={styles.iconButton} onPress={activateSearch}>
                <Search size={20} color={viewMode === 'feed' ? '#ffffff' : Colors.onSurface} />
              </TouchableOpacity>

              <View style={[styles.togglePill, viewMode === 'feed' && styles.togglePillDark]}>
                <TouchableOpacity
                  onPress={() => setViewMode('map')}
                  style={[styles.toggleBtn, viewMode === 'map' && styles.toggleBtnActive]}
                >
                  <Text style={[styles.toggleText, viewMode === 'map' && styles.toggleTextActive]}>Map</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setViewMode('feed')}
                  style={[styles.toggleBtn, viewMode === 'feed' && styles.toggleBtnActive]}
                >
                  <Text style={[styles.toggleText, viewMode === 'feed' && styles.toggleTextActive]}>Feed</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity style={styles.iconButton} onPress={() => router.push('/filters')}>
                <SlidersHorizontal size={20} color={viewMode === 'feed' ? '#ffffff' : Colors.onSurface} />
              </TouchableOpacity>
            </>
          )}
        </View>
      </SafeAreaView>

      {/* Search overlay */}
      {searchActive && renderSearchOverlay()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9f9ff' },
  fullScreen: { ...StyleSheet.absoluteFillObject },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  headerOverlay: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 100 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
  },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
  },
  togglePill: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    padding: 4,
    borderRadius: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  togglePillDark: { backgroundColor: 'rgba(0,0,0,0.35)' },
  toggleBtn: { paddingHorizontal: 20, paddingVertical: 8, borderRadius: 25 },
  toggleBtnActive: { backgroundColor: Colors.primary },
  toggleText: { ...Typography.label, color: Colors.onSurfaceVariant, fontWeight: '700' },
  toggleTextActive: { color: '#ffffff' },

  // Search bar in header
  searchInputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 24,
    paddingHorizontal: Spacing.md,
    height: 48,
    gap: Spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
  },
  searchInput: { flex: 1, ...Typography.body, fontSize: 15, color: Colors.onSurface, paddingVertical: 0 },

  // Search overlay
  searchOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.background,
    zIndex: 90,
    paddingTop: 110,
  },
  searchCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
  },
  searchHintText: { ...Typography.body, color: Colors.onSurfaceVariant, textAlign: 'center', fontSize: 15 },
  searchResultsList: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md },
  searchResultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    gap: Spacing.md,
  },
  searchResultAvatar: { width: 56, height: 56, borderRadius: 28 },
  searchResultInfo: { flex: 1 },
  searchResultName: { ...Typography.title, fontSize: 16, color: Colors.onSurface },
  searchResultLocation: { ...Typography.label, fontSize: 12, color: Colors.onSurfaceVariant, marginTop: 2 },
  searchResultDivider: { height: 1, backgroundColor: 'rgba(0,0,0,0.04)' },

  // Map markers
  mapContainer: { ...StyleSheet.absoluteFillObject },
  mapStatsBadge: {
    position: 'absolute',
    top: 110,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  mapStatsText: { ...Typography.label, color: Colors.onSurface, fontSize: 12 },
  markerWrapper: { alignItems: 'center' },
  markerBubble: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#ffffff',
    borderWidth: 3,
    borderColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 5,
  },
  markerBubbleActive: { borderColor: Colors.primary, transform: [{ scale: 1.1 }] },
  markerAvatar: { width: 42, height: 42, borderRadius: 21 },
  markerAvatarFallback: { backgroundColor: Colors.primary + '30' },
  markerTip: {
    width: 10, height: 10,
    backgroundColor: '#ffffff',
    transform: [{ rotate: '45deg' }],
    marginTop: -5,
    elevation: 1,
  },
  markerTipActive: { backgroundColor: Colors.primary },

  // Bottom card
  bottomCardContainer: { position: 'absolute', bottom: 90, left: Spacing.lg, right: Spacing.lg },
  profileCard: { padding: 0, borderRadius: 24, backgroundColor: '#ffffff', overflow: 'hidden' },
  cardBody: { flexDirection: 'row', alignItems: 'center', padding: Spacing.md, gap: Spacing.md },
  cardAvatar: { width: 68, height: 68, borderRadius: 18 },
  cardInfo: { flex: 1, gap: 2 },
  cardNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardName: { ...Typography.title, fontSize: 17, color: Colors.onSurface, flex: 1 },
  cardLocation: { ...Typography.label, fontSize: 11, color: Colors.onSurfaceVariant },
  cardInterests: { ...Typography.body, fontSize: 13, color: Colors.onSurfaceVariant, marginTop: 2 },
  cardActions: { flexDirection: 'row', gap: 10 },
  skipBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: Colors.background,
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)',
  },
  likeBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: Colors.primary,
    justifyContent: 'center', alignItems: 'center',
  },
  viewProfileLink: { borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.05)', paddingVertical: 12, alignItems: 'center' },
  viewProfileText: { ...Typography.label, color: Colors.primary, fontSize: 12, letterSpacing: 1 },
  emptyCard: { padding: Spacing.lg, alignItems: 'center', gap: Spacing.md },
  emptyMapTitle: { ...Typography.body, color: Colors.onSurfaceVariant, textAlign: 'center' },
  refreshBtn: { paddingHorizontal: 24, paddingVertical: 10, backgroundColor: Colors.primary, borderRadius: 20 },
  refreshBtnText: { ...Typography.label, color: '#ffffff' },

  // Feed
  feedContainer: { flex: 1, backgroundColor: '#000' },
  feedGradient: { position: 'absolute', left: 0, right: 0, bottom: 0, height: height * 0.6 },
  feedOverlay: { flex: 1 },
  feedTop: { paddingHorizontal: Spacing.lg, paddingTop: 60 },
  storyDashes: { flexDirection: 'row', gap: 4, marginBottom: 20 },
  dash: { flex: 1, height: 3, borderRadius: 2 },
  activeDash: { backgroundColor: '#ffffff' },
  inactiveDash: { backgroundColor: 'rgba(255,255,255,0.3)' },
  feedBadgeRow: { alignItems: 'flex-end' },
  recentlyActiveBadge: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, gap: 6,
  },
  greenDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#4ade80' },
  badgeText: { color: '#ffffff', fontSize: 12, fontWeight: '600' },
  feedBottom: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: Spacing.xl, paddingBottom: 120 },
  feedActions: { flexDirection: 'row', justifyContent: 'center', gap: 20, marginBottom: 30 },
  feedCircleBtn: {
    width: 70, height: 70, borderRadius: 35, backgroundColor: '#ffffff',
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.2, shadowRadius: 15, elevation: 10,
  },
  feedInfo: { alignItems: 'center', gap: 10 },
  feedNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  feedNameText: { ...Typography.headline, color: '#ffffff', fontSize: 32 },
  feedBioText: { ...Typography.body, color: '#ffffff', textAlign: 'center', fontSize: 14, opacity: 0.9, paddingHorizontal: 20 },
  feedViewProfileBtn: {
    marginTop: 10, paddingHorizontal: 30, paddingVertical: 12, borderRadius: 25,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', backgroundColor: 'rgba(255,255,255,0.1)',
  },
  feedViewProfileText: { ...Typography.label, color: '#ffffff', fontSize: 14, fontWeight: '700' },

  // Ad card
  sponsoredBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  sponsoredText: { color: '#ffffff', fontSize: 11, fontWeight: '700', letterSpacing: 1.2 },
  adCompanyText: { ...Typography.label, color: 'rgba(255,255,255,0.75)', fontSize: 13, letterSpacing: 0.5, marginBottom: 4 },
  adTitleText: { ...Typography.headline, color: '#ffffff', fontSize: 28, lineHeight: 34 },
  adDescText: { ...Typography.body, color: 'rgba(255,255,255,0.85)', fontSize: 14, lineHeight: 20, marginTop: 4 },
  adButtonRow: { flexDirection: 'row', gap: 12, marginTop: 20, alignItems: 'center' },
  adVisitBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 8,
    backgroundColor: Colors.primary,
    paddingVertical: 15, borderRadius: 50,
  },
  adVisitText: { ...Typography.body, color: '#ffffff', fontWeight: '700', fontSize: 16 },
  adSkipBtn: {
    paddingHorizontal: 20, paddingVertical: 15, borderRadius: 50,
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.4)',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  adSkipText: { ...Typography.body, color: '#ffffff', fontWeight: '600', fontSize: 15 },
});
