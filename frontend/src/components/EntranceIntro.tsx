import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { easeSmooth } from '../lib/motion';
import { NexoraGlitchLogo } from './NexoraGlitchLogo';

const BRAND_TITLE = 'NEXORA';
const SUBTITLE_TEXT = 'SMART CAMPUS OS';

const LETTER_COLORS = [
  'from-cyan-300 to-sky-400',
  'from-sky-300 to-indigo-400',
  'from-indigo-300 to-violet-400',
  'from-violet-300 to-fuchsia-400',
  'from-fuchsia-300 to-cyan-300',
  'from-cyan-200 to-white',
];

const HERO_COLORS = [
  'from-[#5C162E] to-[#8C2345] dark:from-[#F7F2F0] dark:to-[#F2C6D2]',
  'from-[#751C3A] to-[#B8526B] dark:from-[#F2C6D2] dark:to-[#E06C75]',
  'from-[#4A2B2F] to-[#8C2345] dark:from-[#E5A952] dark:to-[#F2C6D2]',
  'from-[#5C162E] to-[#A63A5B] dark:from-[#FFF5F7] dark:to-[#B8526B]',
];

const INTRO_SEEN_KEY = 'nexora_intro_seen';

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
    }, 2600);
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
          transition={{ duration: 0.4, ease: easeSmooth }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#050811]/[0.98] md:backdrop-blur-xl px-4 select-none transform-gpu"
        >
          {/* Holographic Cyan & Violet Studio Glows */}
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
              background: 'radial-gradient(circle, rgba(6,182,212,0.28) 0%, rgba(79,70,229,0.2) 45%, transparent 72%)',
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
              background: 'radial-gradient(circle, rgba(168,85,247,0.28) 0%, rgba(79,70,229,0.18) 45%, transparent 72%)',
            }}
            className="pointer-events-none absolute -bottom-24 -right-20 h-[32rem] w-[32rem] rounded-full transform-gpu"
          />

          {/* Center Motion Graphics Stage */}
          <div className="relative z-10 flex flex-col items-center text-center max-w-4xl">
            {/* Interactive 3D Zoom-Glitch Nexora Logo */}
            <NexoraGlitchLogo size="intro" autoGlitch showHint={false} className="mb-6" />

            {/* Emblem Badge */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.15 }}
              className="mb-4 flex items-center gap-2 rounded-full border border-cyan-400/25 bg-white/5 px-4 py-1.5 backdrop-blur-xl shadow-[0_0_24px_rgba(6,182,212,0.2)]"
            >
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
              <span className="text-[11px] font-semibold tracking-widest uppercase text-cyan-100/90">
                Nexora Campus Platform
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
                      delay: 0.18 + idx * 0.04,
                      ease: easeSmooth,
                    }}
                    className={`inline-block transform-gpu font-headline text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight bg-gradient-to-br ${grad} bg-clip-text text-transparent`}
                  >
                    {char}
                  </motion.span>
                );
              })}
            </div>

            {/* Sweeping Cyan-Indigo-Violet Light Bar */}
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.65, delay: 0.5, ease: easeSmooth }}
              className="mt-4 h-1 w-56 sm:w-80 origin-center rounded-full bg-gradient-to-r from-cyan-400 via-indigo-500 to-purple-500 shadow-[0_0_20px_rgba(6,182,212,0.5)]"
            />

            {/* Letter-by-Letter Subtitle Reveal */}
            <motion.div
              initial={{ opacity: 0, letterSpacing: '0.35em' }}
              animate={{ opacity: 1, letterSpacing: '0.18em' }}
              transition={{ duration: 0.65, delay: 0.65, ease: easeSmooth }}
              className="mt-3.5 flex flex-wrap items-center justify-center text-xs sm:text-sm font-semibold uppercase text-white/80"
              aria-label={SUBTITLE_TEXT}
            >
              {subtitleLetters.map((char, idx) => (
                <motion.span
                  key={`sub-${idx}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.25,
                    delay: 0.65 + idx * 0.02,
                    ease: easeSmooth,
                  }}
                  className={char === ' ' ? 'w-2' : 'inline-block'}
                >
                  {char === ' ' ? '\u00A0' : char}
                </motion.span>
              ))}
            </motion.div>

            <button
              type="button"
              onClick={dismiss}
              className="mt-6 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-medium text-white/80 hover:bg-white/20 hover:text-white transition"
            >
              Enter Nexora →
            </button>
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
