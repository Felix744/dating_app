import { useEffect, useRef, useState } from 'react';
import { Stack, useRouter } from 'expo-router';
import { useFonts, PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import * as SplashScreen from 'expo-splash-screen';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import { AppState, View } from 'react-native';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import { supabase } from '../lib/supabase';
import { registerForPushNotifications, savePushToken } from '../lib/notifications';
import '../global.css';

SplashScreen.preventAutoHideAsync();

export const PROFILE_COMPLETE_KEY = 'vibrant_profile_complete';

export default function RootLayout() {
  const router = useRouter();
  const [authedUserId, setAuthedUserId] = useState<string | null>(null);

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
          setAuthedUserId(session.user.id);

          // Always fetch moderation status — safety-critical, cannot be cached
          const { data: profile } = await supabase
            .from('profiles')
            .select('id, account_status, suspended_until')
            .eq('id', session.user.id)
            .maybeSingle();

          // Permanent ban
          if (profile?.account_status === 'banned') {
            router.replace('/banned' as any);
            SplashScreen.hideAsync();
            return;
          }

          // Active suspension
          if (profile?.account_status === 'suspended' && profile.suspended_until) {
            if (new Date(profile.suspended_until) > new Date()) {
              router.replace({ pathname: '/suspended' as any, params: { until: profile.suspended_until } });
              SplashScreen.hideAsync();
              return;
            }
            // Suspension just expired — reinstate the account
            await supabase.from('profiles').update({
              account_status: 'active',
              suspended_until: null,
              post_suspension_reports: 0,
            }).eq('id', session.user.id);
          }

          // Route based on profile completeness
          if (profile?.id) {
            await SecureStore.setItemAsync(PROFILE_COMPLETE_KEY, 'true');
            router.replace('/(tabs)');
          } else {
            router.replace('/onboarding');
          }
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
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session) {
        setAuthedUserId(session.user.id);
      } else if (event === 'SIGNED_OUT') {
        setAuthedUserId(null);
        SecureStore.deleteItemAsync(PROFILE_COMPLETE_KEY);
        router.replace('/');
      } else if (event === 'PASSWORD_RECOVERY') {
        router.replace('/reset-password');
      }
    });
    return () => subscription.unsubscribe();
  }, [router]);

  // Keep last_seen fresh while the user is in the app
  useEffect(() => {
    if (!authedUserId) return;

    const touch = () => {
      supabase
        .from('profiles')
        .update({ last_seen: new Date().toISOString() })
        .eq('id', authedUserId)
        .then(() => {});
    };

    touch(); // mark online immediately
    const interval = setInterval(touch, 2 * 60 * 1000); // refresh every 2 min

    const sub = AppState.addEventListener('change', (state) => {
      // Update on both foreground (came back) and background (capture "left at" time)
      touch();
    });

    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [authedUserId]);

  // Register push notifications when user is logged in
  useEffect(() => {
    if (!authedUserId) return;
    (async () => {
      const token = await registerForPushNotifications();
      if (token) await savePushToken(authedUserId, token);
    })();
  }, [authedUserId]);

  // Navigate to the right screen when user taps a push notification
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener(response => {
      const data = response.notification.request.content.data as Record<string, string>;
      if (data?.matchId) {
        router.push(`/chat/${data.matchId}`);
      }
    });
    return () => sub.remove();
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
        <Stack.Screen name="suspended" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="banned" options={{ headerShown: false, gestureEnabled: false }} />
      </Stack>
      <StatusBar style="dark" />
    </View>
  );
}
