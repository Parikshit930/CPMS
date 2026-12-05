import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { easeSmooth } from '../lib/motion';

const BRAND_TITLE = 'K.R. MANGALAM';
const SUBTITLE_TEXT = 'PROBLEM MANAGEMENT SYSTEM';

const LETTER_COLORS = [
  'from-[#F7F2F0] to-[#F2C6D2]',
  'from-[#F2C6D2] to-[#E06C75]',
  'from-[#E5A952] to-[#F2C6D2]',
  'from-[#FFF5F7] to-[#B8526B]',
  'from-[#F2C6D2] to-[#FFFFFF]',
  'from-[#E06C75] to-[#E5A952]',
];

const HERO_COLORS = [
  'from-[#5C162E] to-[#8C2345] dark:from-[#F7F2F0] dark:to-[#F2C6D2]',
  'from-[#751C3A] to-[#B8526B] dark:from-[#F2C6D2] dark:to-[#E06C75]',
  'from-[#4A2B2F] to-[#8C2345] dark:from-[#E5A952] dark:to-[#F2C6D2]',
  'from-[#5C162E] to-[#A63A5B] dark:from-[#FFF5F7] dark:to-[#B8526B]',
];

const INTRO_SEEN_KEY = 'krmu_intro_seen';

export function EntranceIntro() {
  const [visible, setVisible] = useState(() => {
    try {
      return !sessionStorage.getItem(INTRO_SEEN_KEY);
    } catch {
      return false;
    }
  });

  const dismiss = () => {
    setVisible(false);
    try {
      sessionStorage.setItem(INTRO_SEEN_KEY, '1');
    } catch {
      // Ignore storage errors in restricted contexts
    }
  };

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => {
      dismiss();
    }, 2400);
    return () => clearTimeout(timer);
  }, [visible]);

  const brandLetters = BRAND_TITLE.split('');
  const subtitleLetters = SUBTITLE_TEXT.split('');

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="dialog"
          aria-label="Welcome animation"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4, ease: easeSmooth }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#12080B]/[0.98] md:backdrop-blur-xl px-4 select-none transform-gpu"
        >
          {/* Warm Burgundy Studio Glows (GPU-composited) */}
          <motion.div
            aria-hidden="true"
            animate={{
              x: [0, 50, -25, 0],
              y: [0, -35, 25, 0],
              scale: [1, 1.12, 0.94, 1],
            }}
            transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
            style={{
              willChange: 'transform',
              background: 'radial-gradient(circle, rgba(140,35,69,0.42) 0%, rgba(92,22,46,0.24) 45%, transparent 72%)',
            }}
            className="pointer-events-none absolute -top-24 -left-20 h-[28rem] w-[28rem] rounded-full transform-gpu"
          />
          <motion.div
            aria-hidden="true"
            animate={{
              x: [0, -45, 30, 0],
              y: [0, 40, -30, 0],
              scale: [1, 0.94, 1.12, 1],
            }}
            transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
            style={{
              willChange: 'transform',
              background: 'radial-gradient(circle, rgba(229,169,82,0.28) 0%, rgba(184,82,107,0.22) 45%, transparent 72%)',
            }}
            className="pointer-events-none absolute -bottom-24 -right-20 h-[32rem] w-[32rem] rounded-full transform-gpu"
          />

          {/* Center Motion Graphics Stage */}
          <div className="relative z-10 flex flex-col items-center text-center max-w-4xl">
            {/* Emblem Badge */}
            <motion.div
              initial={{ opacity: 0, scale: 0.5, rotate: -18 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
              className="mb-6 flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 backdrop-blur-xl shadow-[0_0_30px_rgba(247,188,98,0.25)]"
            >
              <Sparkles className="h-4 w-4 text-[#F7BC62]" />
              <span className="text-xs font-semibold tracking-widest uppercase text-white/90">
                University Campus Portal
              </span>
            </motion.div>

            {/* Colourful Letter-by-Letter Kinetic Brand Title */}
            <div
              className="flex flex-wrap items-center justify-center gap-x-0.5 sm:gap-x-1"
              aria-label={BRAND_TITLE}
            >
              {brandLetters.map((char, idx) => {
                if (char === ' ') {
                  return <span key={`space-${idx}`} className="w-3 sm:w-5" />;
                }
                const grad = LETTER_COLORS[idx % LETTER_COLORS.length];
                return (
                  <motion.span
                    key={`brand-${idx}`}
                    initial={{ opacity: 0, y: 24, scale: 0.85 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{
                      duration: 0.35,
                      delay: 0.1 + idx * 0.035,
                      ease: easeSmooth,
                    }}
                    className={`inline-block transform-gpu font-headline text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight bg-gradient-to-br ${grad} bg-clip-text text-transparent`}
                  >
                    {char}
                  </motion.span>
                );
              })}
            </div>

            {/* Sweeping Burgundy-Gold Light Bar */}
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.7, delay: 0.65, ease: easeSmooth }}
              className="mt-5 h-1 w-56 sm:w-80 origin-center rounded-full bg-gradient-to-r from-[#5C162E] via-[#E5A952] to-[#B8526B] shadow-[0_0_20px_rgba(229,169,82,0.45)]"
            />

            {/* Letter-by-Letter Subtitle Reveal */}
            <motion.div
              initial={{ opacity: 0, letterSpacing: '0.35em' }}
              animate={{ opacity: 1, letterSpacing: '0.16em' }}
              transition={{ duration: 0.75, delay: 0.8, ease: easeSmooth }}
              className="mt-4 flex flex-wrap items-center justify-center text-xs sm:text-sm font-semibold uppercase text-white/85"
              aria-label={SUBTITLE_TEXT}
            >
              {subtitleLetters.map((char, idx) => (
                <motion.span
                  key={`sub-${idx}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.28,
                    delay: 0.78 + idx * 0.02,
                    ease: easeSmooth,
                  }}
                  className={char === ' ' ? 'w-2' : 'inline-block'}
                >
                  {char === ' ' ? '\u00A0' : char}
                </motion.span>
              ))}
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function KineticHeadline({
  text,
  className = '',
}: {
  text: string;
  className?: string;
}) {
  const words = text.split(' ');
  let charCounter = 0;

  return (
    <h1 className={className} aria-label={text}>
      {words.map((word, wIdx) => (
        <span key={`word-${wIdx}`} className="inline-block whitespace-nowrap mr-[0.26em] last:mr-0">
          {word.split('').map((char, cIdx) => {
            const idx = charCounter++;
            const grad = HERO_COLORS[idx % HERO_COLORS.length];
            return (
              <motion.span
                key={`char-${wIdx}-${cIdx}`}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.3,
                  delay: 0.04 + idx * 0.018,
                  ease: easeSmooth,
                }}
                className={`inline-block transform-gpu bg-gradient-to-br ${grad} bg-clip-text text-transparent`}
              >
                {char}
              </motion.span>
            );
          })}
        </span>
      ))}
    </h1>
  );
}
