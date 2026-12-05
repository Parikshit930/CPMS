import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, Smartphone, Share, X } from 'lucide-react';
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
          <div className="glass-box border-[#8B5CF6]/40 p-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="h-11 w-11 shrink-0 rounded-2xl bg-gradient-to-br from-[#4F46E5] via-[#7C3AED] to-[#EC4899] text-white shadow-md flex items-center justify-center">
                <Smartphone className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-heading text-sm font-bold text-[#1E1B4B] dark:text-[#F3E8FF]">
                    Get the KRMU CPMS App
                  </h3>
                  <button
                    type="button"
                    onClick={dismiss}
                    aria-label="Close app download prompt"
                    className="rounded-full p-1 text-[#4C1D95]/70 hover:bg-black/5 dark:text-[#C4B5FD] dark:hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {ios ? (
                  <p className="mt-1 text-xs text-[#4C1D95]/80 dark:text-[#C4B5FD] leading-relaxed">
                    Tap <Share className="inline h-3.5 w-3.5 mx-0.5 text-[#4F46E5] dark:text-[#A78BFA]" />{' '}
                    <strong>Share</strong> in Safari, then choose <strong>Add to Home Screen</strong> to
                    run full-screen like a native app.
                  </p>
                ) : (
                  <>
                    <p className="mt-1 text-xs text-[#4C1D95]/80 dark:text-[#C4B5FD]">
                      Install the standalone app on your phone for instant access and smooth performance.
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {android && (
                        <a
                          href={apkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#4F46E5] via-[#7C3AED] to-[#EC4899] px-3.5 py-2 text-xs font-semibold text-white shadow-md hover:opacity-95 transition-opacity"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download Android App (.apk)
                        </a>
                      )}
                      {canPromptPwa && (
                        <Button
                          type="button"
                          size="sm"
                          variant={android ? 'outline' : 'default'}
                          onClick={handlePwaInstall}
                          className="h-8 rounded-xl text-xs gap-1.5"
                        >
                          <Download className="h-3.5 w-3.5" />
                          {android ? 'Quick Install' : 'Install App'}
                        </Button>
                      )}
                      {!android && !canPromptPwa && (
                        <a
                          href={apkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#4F46E5] via-[#7C3AED] to-[#EC4899] px-3.5 py-2 text-xs font-semibold text-white shadow-md hover:opacity-95 transition-opacity"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download Android App (.apk)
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
