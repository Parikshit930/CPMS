import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import api from './api';

export type AppNotifPermission = 'granted' | 'denied' | 'default' | 'unsupported';

let sharedAudioCtx: AudioContext | null = null;
let channelReady = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

/** Play a pleasant 3-note chime using Web Audio API and vibrate on supported phones. */
export function playNotificationChime() {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([200, 100, 200]);
    }
  } catch {
    // ignore vibration errors
  }

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.11 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.30);
    });
  } catch {
    // ignore audio autoplay restrictions
  }
}

async function ensureNativeChannel() {
  if (channelReady || !Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.createChannel({
      id: 'cpms-alerts',
      name: 'Nexora Task & Pass Alerts',
      description: 'Task reminders, movement pass timeouts, and campus updates',
      importance: 5,
      visibility: 1,
      vibration: true,
    });
    channelReady = true;
  } catch {
    // ignore channel errors on platforms that don't support channels
  }
}

export async function getAppNotificationPermission(): Promise<AppNotifPermission> {
  if (Capacitor.isNativePlatform()) {
    try {
      const status = await LocalNotifications.checkPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'unsupported';
    }
  }
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function subscribeToWebPush(): Promise<boolean> {
  if (Capacitor.isNativePlatform()) return false;
  if (
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    !('Notification' in window)
  ) {
    return false;
  }
  if (Notification.permission !== 'granted') return false;

  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const keyRes = await api.get<{ public_key: string }>('/auth/push/vapid-key/');
      const publicKey = keyRes.data?.public_key;
      if (!publicKey) return false;
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as unknown as BufferSource,
      });
    }
    const json = sub.toJSON();
    const p256dh = json.keys?.p256dh || '';
    const auth = json.keys?.auth || '';
    if (!sub.endpoint || !p256dh || !auth) return false;
    await api.post('/auth/push/subscribe/', {
      endpoint: sub.endpoint,
      p256dh,
      auth,
    });
    return true;
  } catch {
    return false;
  }
}

export async function requestAppNotificationPermission(): Promise<AppNotifPermission> {
  // Unlock audio context on user gesture
  getAudioContext();

  if (Capacitor.isNativePlatform()) {
    try {
      await ensureNativeChannel();
      const res = await LocalNotifications.requestPermissions();
      return res.display === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'unsupported';
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  const perm = await Notification.requestPermission();
  if (perm === 'granted') {
    subscribeToWebPush().catch(() => {});
  }
  return perm;
}

export async function sendAppNotification(opts: {
  title: string;
  body: string;
  tag?: string;
  playSound?: boolean;
  scheduleAt?: Date;
}): Promise<boolean> {
  const { title, body, tag, playSound = true, scheduleAt } = opts;
  const isFutureSchedule = scheduleAt && scheduleAt.getTime() > Date.now() + 2000;

  if (playSound && !isFutureSchedule) {
    playNotificationChime();
  }

  if (Capacitor.isNativePlatform()) {
    try {
      await ensureNativeChannel();
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') return false;
      const notifId = Math.floor(Date.now() % 2147483000);
      await LocalNotifications.schedule({
        notifications: [
          {
            id: notifId,
            title,
            body,
            channelId: 'cpms-alerts',
            schedule: { at: isFutureSchedule ? scheduleAt : new Date(Date.now() + 250) },
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  if (isFutureSchedule) return true;

  const notifOptions: NotificationOptions & { vibrate?: number[]; silent?: boolean } = {
    body,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: tag || `cpms-${Date.now()}`,
    silent: false,
    requireInteraction: true,
    vibrate: [200, 100, 200],
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, notifOptions);
        return true;
      }
    }
    new Notification(title, notifOptions);
    return true;
  } catch {
    return false;
  }
}

export type NotifPrefs = {
  class10m: boolean;
  todoReminders: boolean;
  movementAlerts: boolean;
};

export const NOTIF_PREFS_KEY = 'cpms_notif_prefs_v1';

export function readNotifPrefs(): NotifPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(NOTIF_PREFS_KEY) || '{}');
    return {
      class10m: raw.class10m !== false,
      todoReminders: raw.todoReminders !== false,
      movementAlerts: raw.movementAlerts !== false,
    };
  } catch {
    return { class10m: true, todoReminders: true, movementAlerts: true };
  }
}
