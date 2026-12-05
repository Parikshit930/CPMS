import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const APK_DOWNLOAD_URL =
  import.meta.env.VITE_ANDROID_APK_URL ||
  'https://github.com/Parikshit930/CPMS/releases/latest/download/krmu-cpms.apk';

export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((window.navigator as unknown as { standalone?: boolean }).standalone)
  );
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function isAndroidDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /android/i.test(navigator.userAgent);
}

let cachedPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<(p: BeforeInstallPromptEvent | null) => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    cachedPrompt = e as BeforeInstallPromptEvent;
    listeners.forEach((fn) => fn(cachedPrompt));
  });
}

export function useAppInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(cachedPrompt);

  const isNative = Capacitor.isNativePlatform();
  const isStandalone = isStandaloneMode();
  const ios = isIosDevice();
  const android = isAndroidDevice();

  useEffect(() => {
    const handler = (p: BeforeInstallPromptEvent | null) => setDeferredPrompt(p);
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  const triggerPwaInstall = async (): Promise<boolean> => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    cachedPrompt = null;
    listeners.forEach((fn) => fn(null));
    return outcome === 'accepted';
  };

  return {
    isNative,
    isStandalone,
    ios,
    android,
    canPromptPwa: Boolean(deferredPrompt),
    triggerPwaInstall,
    apkUrl: APK_DOWNLOAD_URL,
  };
}
