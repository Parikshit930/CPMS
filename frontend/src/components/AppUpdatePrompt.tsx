import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { RefreshCw, Download, X } from 'lucide-react';
import { Button } from './ui/button';
import { useToast } from './Toast';
import { sendAppNotification } from '../lib/notifications';
import { easeSmooth } from '../lib/motion';
import { APK_DOWNLOAD_URL } from '../lib/appInstall';

type VersionManifest = {
  version: string;
  builtAt?: string;
  apkUrl?: string;
};

const WEB_ORIGIN = (
  import.meta.env.VITE_APP_WEB_URL || 'https://krmu-cpms-web.onrender.com'
).replace(/\/+$/, '');

const JUST_UPDATED_KEY = 'cpms_just_updated_version';

export function AppUpdatePrompt() {
  const { addToast } = useToast();
  const [available, setAvailable] = useState<VersionManifest | null>(null);
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  const isNative = Capacitor.isNativePlatform();

  useEffect(() => {
    try {
      const updatedFrom = sessionStorage.getItem(JUST_UPDATED_KEY);
      if (updatedFrom) {
        sessionStorage.removeItem(JUST_UPDATED_KEY);
        addToast('Nexora updated to the latest version!', 'success');
      }
    } catch {
      // Ignore storage errors
    }
  }, [addToast]);

  const checkForUpdate = useCallback(async () => {
    try {
      const base = isNative ? WEB_ORIGIN : '';
      const res = await fetch(`${base}/version.json?t=${Date.now()}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = (await res.json()) as VersionManifest;
      if (!data?.version) return;
      if (data.version !== __APP_VERSION__) {
        setAvailable(data);
        if (isNative) {
          const notifKey = `cpms_update_notified_${data.version}`;
          if (!localStorage.getItem(notifKey)) {
            localStorage.setItem(notifKey, '1');
            void sendAppNotification({
              title: 'Nexora Update Available',
              body: `Version ${data.version} is live. Open Nexora and tap Download Update to install.`,
              tag: `cpms-update-${data.version}`,
            });
          }
        }
      }
    } catch {
      // Ignore transient network errors
    }
  }, [isNative]);

  useEffect(() => {
    const initialTimer = setTimeout(() => {
      void checkForUpdate();
    }, 2500);

    const interval = setInterval(() => {
      void checkForUpdate();
    }, 45000);

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdate();
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    // Also detect Service Worker updates on Web / iOS PWA / Android PWA
    let regRef: ServiceWorkerRegistration | null = null;
    if (!isNative && 'serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration().then((reg) => {
        if (!reg) return;
        regRef = reg;
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              void checkForUpdate();
            }
          });
        });
      }).catch(() => {});
    }

    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      void regRef;
    };
  }, [checkForUpdate, isNative]);

  const handleUpdate = async () => {
    if (!available) return;

    if (isNative) {
      const targetUrl = available.apkUrl || APK_DOWNLOAD_URL;
      try {
        await Browser.open({ url: targetUrl });
      } catch {
        window.open(targetUrl, '_blank', 'noopener,noreferrer');
      }
      setDismissedVersion(available.version);
      return;
    }

    setUpdating(true);
    try {
      sessionStorage.setItem(JUST_UPDATED_KEY, available.version);
    } catch {
      // Ignore storage errors
    }

    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.update();
          reg.waiting?.postMessage({ type: 'SKIP_WAITING' });
        }
      }
    } catch {
      // Ignore cleanup errors and reload anyway
    }

    window.location.reload();
  };

  const visible = Boolean(available && available.version !== dismissedVersion);

  return (
    <AnimatePresence>
      {visible && available && (
        <motion.div
          role="dialog"
          aria-label="App update available"
          initial={{ opacity: 0, y: -24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.96 }}
          transition={{ duration: 0.25, ease: easeSmooth }}
          className="fixed top-4 left-4 right-4 z-[90] mx-auto max-w-md pt-[env(safe-area-inset-top)]"
        >
          <div className="glass-box border-[#10B981]/50 p-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <img
                src="/krmu-logo.png"
                alt="Nexora"
                className="h-10 w-10 shrink-0 rounded-xl bg-white p-0.5 border border-[#A7F3D0] object-contain shadow-sm"
              />

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-heading text-sm font-bold text-[#1E1B4B] dark:text-[#F3E8FF]">
                    Nexora Update Available
                  </h3>
                  <button
                    type="button"
                    onClick={() => setDismissedVersion(available.version)}
                    aria-label="Dismiss update notification"
                    className="rounded-full p-1 text-[#4C1D95]/70 hover:bg-black/5 dark:text-[#C4B5FD] dark:hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <p className="mt-0.5 text-xs text-[#4C1D95]/80 dark:text-[#C4B5FD]">
                  A new version of Nexora is live. Update now to get the latest fixes and features.
                </p>

                <div className="mt-3 flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleUpdate}
                    disabled={updating}
                    className="h-8 rounded-xl text-xs gap-1.5"
                  >
                    {isNative ? (
                      <Download className="h-3.5 w-3.5" />
                    ) : (
                      <RefreshCw className={`h-3.5 w-3.5 ${updating ? 'animate-spin' : ''}`} />
                    )}
                    {updating ? 'Updating...' : 'Update App'}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
