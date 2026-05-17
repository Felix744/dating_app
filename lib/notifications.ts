import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { supabase } from './supabase';

// Show notifications when the app is foregrounded
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function registerForPushNotifications(): Promise<string | null> {
  // Push tokens only work on real devices
  if (!Device.isDevice) return null;
  if (Platform.OS === 'web') return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Vibrant',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#6C63FF',
    });
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  const { status } = existing === 'granted'
    ? { status: existing }
    : await Notifications.requestPermissionsAsync();

  if (status !== 'granted') return null;

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    (Constants as any).easConfig?.projectId;

  if (!projectId || projectId === 'your-eas-project-id') return null;

  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return data ?? null;
  } catch {
    return null;
  }
}

export async function savePushToken(userId: string, token: string) {
  await supabase
    .from('profiles')
    .update({ push_token: token })
    .eq('id', userId);
}

async function sendExpoNotification(payload: {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}) {
  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Accept-encoding': 'gzip, deflate',
      },
      body: JSON.stringify({ sound: 'default', ...payload }),
    });
  } catch {
    // Notification delivery failures are non-critical
  }
}

export async function sendMatchNotification(
  recipientPushToken: string,
  senderName: string,
  matchId: string,
) {
  await sendExpoNotification({
    to: recipientPushToken,
    title: "It's a Match! 💕",
    body: `You and ${senderName} liked each other`,
    data: { matchId, type: 'match' },
  });
}

export async function sendMessageNotification(
  recipientPushToken: string,
  senderName: string,
  message: string,
  matchId: string,
) {
  const body = message.length > 80 ? message.slice(0, 77) + '…' : message;
  await sendExpoNotification({
    to: recipientPushToken,
    title: senderName,
    body,
    data: { matchId, type: 'message' },
  });
}
