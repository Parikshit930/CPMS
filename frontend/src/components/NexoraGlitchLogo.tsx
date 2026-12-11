import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';

interface NexoraGlitchLogoProps {
  /** Visual size preset */
  size?: 'hero' | 'intro';
  /** Auto-trigger a zoom-glitch burst on mount */
  autoGlitch?: boolean;
  /** Optional className on outer wrapper */
  className?: string;
  /** Show subtle interactive hint pill */
  showHint?: boolean;
}

export function NexoraGlitchLogo({
  size = 'hero',
  autoGlitch = true,
  className = '',
  showHint = true,
}: NexoraGlitchLogoProps) {
  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const [glitchKey, setGlitchKey] = useState(0);
  const [isGlitching, setIsGlitching] = useState(autoGlitch && !prefersReducedMotion);
  const [isHovered, setIsHovered] = useState(false);

  // 3D pointer tilt values (-0.5 to 0.5 normalized)
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 240, damping: 22, mass: 0.6 });
  const smoothY = useSpring(pointerY, { stiffness: 240, damping: 22, mass: 0.6 });

  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-16, 16]);
  const rotateX = useTransform(smoothY, [-0.5, 0.5], [16, -16]);
  const sheenX = useTransform(smoothX, [-0.5, 0.5], ['15%', '85%']);
  const sheenY = useTransform(smoothY, [-0.5, 0.5], ['15%', '85%']);

  const triggerGlitch = useCallback(() => {
    if (prefersReducedMotion) return;
    setGlitchKey((k) => k + 1);
    setIsGlitching(true);
  }, [prefersReducedMotion]);

  useEffect(() => {
    if (!isGlitching) return;
    const t = setTimeout(() => setIsGlitching(false), 780);
    return () => clearTimeout(t);
  }, [isGlitching, glitchKey]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    pointerX.set(Math.max(-0.5, Math.min(0.5, nx)));
    pointerY.set(Math.max(-0.5, Math.min(0.5, ny)));
  };

  const handlePointerLeave = () => {
    setIsHovered(false);
    pointerX.set(0);
    pointerY.set(0);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      triggerGlitch();
    }
  };

  const boxSize =
    size === 'intro'
      ? 'w-44 h-44 sm:w-56 sm:h-56 md:w-64 md:h-64'
      : 'w-36 h-36 sm:w-44 sm:h-44 lg:w-48 lg:h-48';

  return (
    <div className={`relative flex flex-col items-center select-none ${className}`}>
      <div
        ref={containerRef}
        role="button"
        tabIndex={0}
        aria-label="Interactive 3D Nexora logo — click or move pointer to trigger zoom glitch"
        onClick={triggerGlitch}
        onKeyDown={handleKeyDown}
        onPointerEnter={() => setIsHovered(true)}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{ perspective: 1000 }}
        className={`group relative ${boxSize} cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-3xl`}
      >
        {/* Ambient Holographic Aura */}
        <motion.div
          aria-hidden="true"
          animate={
            isGlitching
              ? { scale: [0.85, 1.28, 1.05], opacity: [0.4, 0.95, 0.65] }
              : { scale: isHovered ? 1.12 : 1, opacity: isHovered ? 0.8 : 0.55 }
          }
          transition={{ duration: 0.55, ease: 'easeOut' }}
          className="pointer-events-none absolute -inset-4 rounded-[2rem] blur-2xl"
          style={{
            background:
              'radial-gradient(circle at 35% 35%, rgba(6,182,212,0.55), rgba(79,70,229,0.45) 50%, rgba(168,85,247,0.45) 85%, transparent)',
          }}
        />

        {/* Zoom-Glitch Shockwave Ring */}
        {isGlitching && !prefersReducedMotion && (
          <motion.div
            key={`ring-${glitchKey}`}
            aria-hidden="true"
            initial={{ scale: 0.72, opacity: 0.9 }}
            animate={{ scale: 1.48, opacity: 0 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute inset-0 rounded-3xl border-2 border-cyan-400/80 shadow-[0_0_24px_rgba(6,182,212,0.7)]"
          />
        )}

        {/* 3D Tilting & Zoom-Glitching Stage */}
        <motion.div
          key={`stage-${glitchKey}`}
          style={{
            rotateX: prefersReducedMotion ? 0 : rotateX,
            rotateY: prefersReducedMotion ? 0 : rotateY,
            transformStyle: 'preserve-3d',
          }}
          initial={
            autoGlitch && !prefersReducedMotion
              ? { scale: 1.55, opacity: 0, filter: 'brightness(1.6) saturate(1.4)' }
              : false
          }
          animate={
            isGlitching && !prefersReducedMotion
              ? {
                  scale: [1.34, 0.93, 1.06, 0.99, 1],
                  x: [0, -6, 7, -3, 2, 0],
                  y: [0, 3, -4, 2, 0],
                  skewX: [0, -5, 4, -2, 0],
                  opacity: 1,
                  filter: [
                    'brightness(1.45) contrast(1.2)',
                    'brightness(1.15) contrast(1.1)',
                    'brightness(1) contrast(1)',
                  ],
                }
              : {
                  scale: isHovered ? 1.04 : 1,
                  x: 0,
                  y: 0,
                  skewX: 0,
                  opacity: 1,
                  filter: 'brightness(1) contrast(1)',
                }
          }
          transition={{
            duration: isGlitching ? 0.62 : 0.25,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="relative h-full w-full overflow-hidden rounded-3xl border border-white/20 bg-[#050811] shadow-[0_24px_60px_-12px_rgba(6,182,212,0.45),0_0_32px_rgba(168,85,247,0.3)] transform-gpu"
        >
          {/* Base 4K-crisp 3D Nexora Logo */}
          <img
            src="/nexora-logo-3d.webp"
            alt="Nexora 3D Logo"
            draggable={false}
            className="h-full w-full object-cover select-none"
          />

          {/* Chromatic Aberration Layer 1 — Cyan Slice */}
          {isGlitching && !prefersReducedMotion && (
            <motion.img
              src="/nexora-logo-3d.webp"
              alt=""
              aria-hidden="true"
              draggable={false}
              initial={{ x: -10, opacity: 0.85 }}
              animate={{
                x: [-14, 10, -8, 4, 0],
                y: [2, -3, 2, 0],
                opacity: [0.85, 0.65, 0.8, 0],
              }}
              transition={{ duration: 0.58, ease: 'easeOut' }}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover mix-blend-screen"
              style={{
                filter: 'drop-shadow(-4px 0 0 rgba(6,182,212,0.9)) hue-rotate(-25deg) saturate(1.8)',
                clipPath: 'inset(14% 0 46% 0)',
              }}
            />
          )}

          {/* Chromatic Aberration Layer 2 — Magenta/Violet Slice */}
          {isGlitching && !prefersReducedMotion && (
            <motion.img
              src="/nexora-logo-3d.webp"
              alt=""
              aria-hidden="true"
              draggable={false}
              initial={{ x: 10, opacity: 0.85 }}
              animate={{
                x: [14, -12, 7, -3, 0],
                y: [-2, 4, -2, 0],
                opacity: [0.85, 0.7, 0.75, 0],
              }}
              transition={{ duration: 0.58, ease: 'easeOut' }}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover mix-blend-screen"
              style={{
                filter: 'drop-shadow(4px 0 0 rgba(168,85,247,0.95)) hue-rotate(35deg) saturate(1.8)',
                clipPath: 'inset(52% 0 12% 0)',
              }}
            />
          )}

          {/* Digital Scanline Sweep during Glitch */}
          {isGlitching && !prefersReducedMotion && (
            <motion.div
              aria-hidden="true"
              initial={{ y: '-100%', opacity: 0.9 }}
              animate={{ y: '140%', opacity: 0 }}
              transition={{ duration: 0.52, ease: 'easeInOut' }}
              className="pointer-events-none absolute inset-x-0 h-10 bg-gradient-to-b from-transparent via-cyan-300/45 to-transparent mix-blend-screen"
            />
          )}

          {/* Interactive Pointer Specular Sheen */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
            style={{
              background: useTransform(
                [sheenX, sheenY],
                ([x, y]) =>
                  `radial-gradient(circle at ${x} ${y}, rgba(255,255,255,0.22) 0%, rgba(6,182,212,0.08) 38%, transparent 70%)`
              ),
            }}
          />

          {/* Subtle Glass Inner Rim */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-3xl ring-1 ring-inset ring-white/20"
          />
        </motion.div>
      </div>

      {showHint && (
        <button
          type="button"
          onClick={triggerGlitch}
          className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-medium tracking-wide text-cyan-200/90 backdrop-blur-md transition hover:bg-white/20 hover:text-white"
        >
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
          <span>Interactive 3D · Tap to Glitch</span>
        </button>
      )}
    </div>
  );
}
