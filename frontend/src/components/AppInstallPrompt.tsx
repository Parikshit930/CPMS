import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, Share, X } from 'lucide-react';
import { Button } from './ui/button';
import { easeSmooth } from '../lib/motion';
import { useAppInstall } from '../lib/appInstall';

const DISMISS_KEY = 'krmu_app_prompt_dismissed_at';
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function AppInstallPrompt() {
  const { isNative, isStandalone, ios, android, canPromptPwa, triggerPwaInstall, apkUrl } =
    useAppInstall();
  const [dismissed, setDismissed] = useState(() => {
    try {
      const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || '0');
      return Boolean(dismissedAt && Date.now() - dismissedAt < DISMISS_TTL_MS);
    } catch {
      return false;
    }
  });
  const [mobileReady, setMobileReady] = useState(false);

  useEffect(() => {
    if (isNative || isStandalone || dismissed || !(android || ios)) return;
    const timer = setTimeout(() => {
      setMobileReady(true);
    }, 1800);
    return () => clearTimeout(timer);
  }, [isNative, isStandalone, dismissed, android, ios]);

  const visible = !isNative && !isStandalone && !dismissed && (canPromptPwa || mobileReady);

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
  };

  const handlePwaInstall = async () => {
    const accepted = await triggerPwaInstall();
    if (accepted) {
      setDismissed(true);
    }
  };

  if (isNative || isStandalone) return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="dialog"
          aria-label="Download mobile app"
          initial={{ opacity: 0, y: 32, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.96 }}
          transition={{ duration: 0.25, ease: easeSmooth }}
          className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-md pb-[env(safe-area-inset-bottom)]"
        >
          <div className="glass-box border-[#5C162E]/35 p-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <img
                src="/krmu-logo.png"
                alt="KRMU CPMS"
                className="h-11 w-11 shrink-0 rounded-2xl bg-white p-1 border border-white/60 object-contain shadow-md"
              />

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-heading text-sm font-bold text-[#1F1A1C] dark:text-[#F7F2F0]">
                    Install KRMU Campus App (PWA)
                  </h3>
                  <button
                    type="button"
                    onClick={dismiss}
                    aria-label="Close app download prompt"
                    className="rounded-full p-1 text-slate-600 hover:bg-black/5 dark:text-slate-300 dark:hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {ios ? (
                  <p className="mt-1 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    Tap <Share className="inline h-3.5 w-3.5 mx-0.5 text-[#5C162E] dark:text-[#F2C6D2]" />{' '}
                    <strong>Share</strong> in Safari, then choose <strong>Add to Home Screen</strong> to
                    run full-screen with auto-updates.
                  </p>
                ) : (
                  <>
                    <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                      Install as an auto-updating PWA on your home screen for instant speed and notifications.
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {canPromptPwa && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={handlePwaInstall}
                          className="h-8 rounded-xl bg-gradient-to-r from-[#5C162E] to-[#8C2345] text-white text-xs gap-1.5"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Install PWA App
                        </Button>
                      )}
                      {android && (
                        <a
                          href={apkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#5C162E]/30 dark:border-white/25 px-3 py-1.5 text-xs font-semibold hover:bg-white/40 dark:hover:bg-white/10 transition-colors"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Android APK
                        </a>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
