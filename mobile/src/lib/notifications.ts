import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { authApi } from './api';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function setupNativeNotifications(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('cpms-alerts', {
      name: 'CPMS Task & Pass Alerts',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 150, 250],
      sound: 'default',
      enableVibrate: true,
    });
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;
  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  return finalStatus === 'granted';
}

export async function registerExpoPushToken(): Promise<string | null> {
  try {
    const granted = await setupNativeNotifications();
    if (!granted) return null;
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId;
    const tokenRes = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    const tok = tokenRes?.data;
    if (tok) {
      await authApi.registerExpoPush(tok, Platform.OS);
      return tok;
    }
    return null;
  } catch {
    return null;
  }
}

export async function fireNativeNotification(title: string, body: string) {
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
      },
      trigger: null,
    });
  } catch {
    // ignore scheduling error if permission not granted
  }
}

export async function scheduleNativeReminder(title: string, body: string, atDate: Date) {
  if (atDate.getTime() <= Date.now() + 2000) return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: atDate,
        channelId: Platform.OS === 'android' ? 'cpms-alerts' : undefined,
      },
    });
  } catch {
    // ignore scheduling error
  }
}
