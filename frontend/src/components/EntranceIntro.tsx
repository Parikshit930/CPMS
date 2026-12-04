import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { easeSmooth } from '../lib/motion';

const BRAND_TITLE = 'K.R. MANGALAM';
const SUBTITLE_TEXT = 'PROBLEM MANAGEMENT SYSTEM';

const LETTER_COLORS = [
  'from-[#38BDF8] to-[#818CF8]',
  'from-[#34D399] to-[#2DD4BF]',
  'from-[#F7BC62] to-[#F59E0B]',
  'from-[#FB7185] to-[#F472B6]',
  'from-[#A78BFA] to-[#60A5FA]',
  'from-[#2DD4BF] to-[#34D399]',
];

const HERO_COLORS = [
  'from-[#0B1F3A] via-[#2563EB] to-[#0284C7] dark:from-[#38BDF8] dark:to-[#818CF8]',
  'from-[#047857] to-[#0D9488] dark:from-[#34D399] dark:to-[#2DD4BF]',
  'from-[#805600] to-[#D97706] dark:from-[#F7BC62] dark:to-[#F59E0B]',
  'from-[#BE123C] to-[#9333EA] dark:from-[#FB7185] dark:to-[#F472B6]',
  'from-[#4338CA] to-[#0284C7] dark:from-[#A78BFA] dark:to-[#60A5FA]',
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
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.55, ease: easeSmooth }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#061121]/95 backdrop-blur-2xl px-4 select-none"
        >
          {/* Colourful Motion Graphics Aurora Orbs (GPU-composited 60fps) */}
          <motion.div
            aria-hidden="true"
            animate={{
              x: [0, 60, -30, 0],
              y: [0, -40, 30, 0],
              scale: [1, 1.15, 0.92, 1],
            }}
            transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
            style={{
              willChange: 'transform',
              background: 'radial-gradient(circle, rgba(56,189,248,0.38) 0%, rgba(99,102,241,0.28) 45%, transparent 72%)',
            }}
            className="pointer-events-none absolute -top-24 -left-20 h-[28rem] w-[28rem] rounded-full transform-gpu"
          />
          <motion.div
            aria-hidden="true"
            animate={{
              x: [0, -55, 35, 0],
              y: [0, 45, -35, 0],
              scale: [1, 0.92, 1.14, 1],
            }}
            transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
            style={{
              willChange: 'transform',
              background: 'radial-gradient(circle, rgba(247,188,98,0.35) 0%, rgba(251,113,133,0.24) 45%, transparent 72%)',
            }}
            className="pointer-events-none absolute -bottom-24 -right-20 h-[32rem] w-[32rem] rounded-full transform-gpu"
          />
          <motion.div
            aria-hidden="true"
            animate={{
              scale: [0.95, 1.12, 0.95],
              rotate: [0, 180, 360],
            }}
            transition={{ duration: 12, repeat: Infinity, ease: 'linear' }}
            style={{
              willChange: 'transform',
              background: 'radial-gradient(circle, rgba(16,185,129,0.28) 0%, rgba(45,212,191,0.18) 45%, transparent 72%)',
            }}
            className="pointer-events-none absolute h-[24rem] w-[24rem] rounded-full transform-gpu"
          />

          {/* Skip Button */}
          <motion.button
            type="button"
            onClick={dismiss}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.35 }}
            className="absolute top-5 right-5 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-semibold text-white/85 backdrop-blur-md hover:bg-white/20 hover:text-white transition-colors"
          >
            Skip Intro
          </motion.button>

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
              style={{ perspective: 900 }}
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
                    initial={{ opacity: 0, y: 38, rotateX: -75, scale: 0.65 }}
                    animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
                    transition={{
                      type: 'spring',
                      stiffness: 320,
                      damping: 22,
                      delay: 0.15 + idx * 0.045,
                    }}
                    className={`inline-block font-headline text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight bg-gradient-to-br ${grad} bg-clip-text text-transparent drop-shadow-[0_6px_18px_rgba(56,189,248,0.22)]`}
                  >
                    {char}
                  </motion.span>
                );
              })}
            </div>

            {/* Sweeping Colourful Light Bar */}
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.7, delay: 0.65, ease: easeSmooth }}
              className="mt-5 h-1 w-56 sm:w-80 origin-center rounded-full bg-gradient-to-r from-[#38BDF8] via-[#F7BC62] via-50% to-[#34D399] shadow-[0_0_20px_rgba(247,188,98,0.55)]"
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
                initial={{ opacity: 0, y: 20, scale: 0.85 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{
                  type: 'spring',
                  stiffness: 340,
                  damping: 24,
                  delay: 0.06 + idx * 0.024,
                }}
                whileHover={{
                  y: -4,
                  scale: 1.08,
                  transition: { duration: 0.16 },
                }}
                className={`inline-block bg-gradient-to-br ${grad} bg-clip-text text-transparent animate-gradient-text cursor-default`}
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
