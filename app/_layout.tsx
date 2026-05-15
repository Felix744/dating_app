import { useEffect } from 'react';
import { Stack, useRouter } from 'expo-router';
import { useFonts, PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import * as SplashScreen from 'expo-splash-screen';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import * as Linking from 'expo-linking';
import { supabase } from '../lib/supabase';
import '../global.css';

SplashScreen.preventAutoHideAsync();

export const PROFILE_COMPLETE_KEY = 'vibrant_profile_complete';

export default function RootLayout() {
  const router = useRouter();

  const [loaded, error] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  // On font load: check session, route, then hide splash — no intermediate flash
  useEffect(() => {
    if (!loaded && !error) return;

    const init = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();

        if (session) {
          // Fast path: local flag set during onboarding/login — no network needed
          const cached = await SecureStore.getItemAsync(PROFILE_COMPLETE_KEY);
          if (cached === 'true') {
            router.replace('/(tabs)');
            SplashScreen.hideAsync();
            return;
          }

          // Slow path: first run after install or cache cleared — hit network once
          const { data: profile } = await supabase
            .from('profiles')
            .select('id')
            .eq('id', session.user.id)
            .maybeSingle();

          if (profile) {
            await SecureStore.setItemAsync(PROFILE_COMPLETE_KEY, 'true');
          }

          router.replace(profile ? '/(tabs)' : '/onboarding');
          SplashScreen.hideAsync();
          return;
        }
      } catch {}

      // No session → show welcome screen
      SplashScreen.hideAsync();
    };

    init();
  }, [loaded, error]);

  // Handle ongoing auth events
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        SecureStore.deleteItemAsync(PROFILE_COMPLETE_KEY);
        router.replace('/');
      } else if (event === 'PASSWORD_RECOVERY') {
        router.replace('/reset-password');
      }
    });
    return () => subscription.unsubscribe();
  }, [router]);

  // Handle deep links from Supabase email confirmation
  useEffect(() => {
    const handleDeepLink = async (url: string) => {
      const isRecovery = url.includes('type=recovery');

      if (url.includes('code=')) {
        const { error: err } = await supabase.auth.exchangeCodeForSession(url);
        if (!err && !isRecovery) {
          const { data: { session } } = await supabase.auth.getSession();
          if (session) {
            const { data: profile } = await supabase
              .from('profiles').select('id').eq('id', session.user.id).maybeSingle();
            if (profile) await SecureStore.setItemAsync(PROFILE_COMPLETE_KEY, 'true');
            router.replace(profile ? '/(tabs)' : '/onboarding');
          }
        }
      } else if (url.includes('access_token=')) {
        const params = new URLSearchParams(url.split('#')[1]);
        const access_token = params.get('access_token');
        const refresh_token = params.get('refresh_token');
        const type = params.get('type');
        if (access_token && refresh_token) {
          await supabase.auth.setSession({ access_token, refresh_token });
          if (type === 'recovery') return;
          const { data: { session } } = await supabase.auth.getSession();
          if (session) {
            const { data: profile } = await supabase
              .from('profiles').select('id').eq('id', session.user.id).maybeSingle();
            if (profile) await SecureStore.setItemAsync(PROFILE_COMPLETE_KEY, 'true');
            router.replace(profile ? '/(tabs)' : '/onboarding');
          }
        }
      }
    };

    Linking.getInitialURL().then((url) => { if (url) handleDeepLink(url); });
    const sub = Linking.addEventListener('url', ({ url }) => handleDeepLink(url));
    return () => sub.remove();
  }, [router]);

  if (!loaded && !error) return null;

  return (
    <View style={{ flex: 1, backgroundColor: '#f9f9ff' }}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="index" options={{ headerShown: false }} />
      </Stack>
      <StatusBar style="dark" />
    </View>
  );
}
