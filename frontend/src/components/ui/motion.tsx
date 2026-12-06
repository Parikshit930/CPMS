import { useEffect, useState, type ReactNode } from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { cn } from '../../lib/utils';
import { easeSmooth } from '../../lib/motion';

export function AmbientBackdrop({ variant = 'default' }: { variant?: 'default' | 'portal' }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
    >
      {/* Static lightweight glows on mobile for locked 60fps scrolling */}
      <div
        className="md:hidden absolute -top-24 -left-20 h-72 w-72 rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(140,35,69,0.18) 0%, rgba(184,82,107,0.10) 50%, transparent 72%)',
        }}
      />
      <div
        className="md:hidden absolute top-1/3 -right-20 h-72 w-72 rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(229,169,82,0.16) 0%, rgba(217,184,174,0.12) 50%, transparent 72%)',
        }}
      />

      {/* Animated GPU-composited studio orbs on desktop */}
      <motion.div
        animate={{
          x: [0, 42, -22, 0],
          y: [0, -32, 24, 0],
          scale: [1, 1.08, 0.96, 1],
        }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        style={{
          willChange: 'transform',
          background:
            'radial-gradient(circle, rgba(140,35,69,0.22) 0%, rgba(184,82,107,0.15) 45%, rgba(92,22,46,0) 72%)',
        }}
        className={cn(
          'hidden md:block absolute -top-32 -left-24 rounded-full transform-gpu',
          variant === 'portal' ? 'h-[28rem] w-[28rem]' : 'h-[36rem] w-[36rem]'
        )}
      />
      <motion.div
        animate={{
          x: [0, -44, 28, 0],
          y: [0, 36, -24, 0],
          scale: [1, 0.94, 1.08, 1],
        }}
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
        style={{
          willChange: 'transform',
          background:
            'radial-gradient(circle, rgba(229,169,82,0.20) 0%, rgba(217,184,174,0.16) 45%, rgba(184,82,107,0) 72%)',
        }}
        className={cn(
          'hidden md:block absolute top-1/4 -right-28 rounded-full transform-gpu',
          variant === 'portal' ? 'h-[26rem] w-[26rem]' : 'h-[34rem] w-[34rem]'
        )}
      />
      <motion.div
        animate={{
          x: [0, 28, -32, 0],
          y: [0, -24, 30, 0],
          scale: [1, 1.06, 0.95, 1],
        }}
        transition={{ duration: 25, repeat: Infinity, ease: 'easeInOut' }}
        style={{
          willChange: 'transform',
          background:
            'radial-gradient(circle, rgba(108,138,228,0.16) 0%, rgba(91,168,143,0.14) 45%, rgba(92,22,46,0) 72%)',
        }}
        className="hidden md:block absolute -bottom-32 left-1/3 h-[28rem] w-[28rem] rounded-full transform-gpu"
      />
      {/* Premium 4-corner ambient edge lights */}
      <div
        className="absolute -top-20 -left-20 h-80 w-80 rounded-full blur-3xl opacity-65"
        style={{
          background: 'radial-gradient(circle, rgba(16,185,129,0.22) 0%, transparent 70%)',
        }}
      />
      <div
        className="absolute -top-20 -right-20 h-80 w-80 rounded-full blur-3xl opacity-65"
        style={{
          background: 'radial-gradient(circle, rgba(56,189,248,0.22) 0%, transparent 70%)',
        }}
      />
      <div
        className="absolute -bottom-24 -left-20 h-80 w-80 rounded-full blur-3xl opacity-55"
        style={{
          background: 'radial-gradient(circle, rgba(129,140,248,0.20) 0%, transparent 70%)',
        }}
      />
      <div
        className="absolute -bottom-24 -right-20 h-80 w-80 rounded-full blur-3xl opacity-60"
        style={{
          background: 'radial-gradient(circle, rgba(245,158,11,0.20) 0%, transparent 70%)',
        }}
      />
    </div>
  );
}

export function PageTransition({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: easeSmooth }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface GlassBoxProps extends HTMLMotionProps<'div'> {
  hoverLift?: boolean;
  delay?: number;
}

export function GlassBox({
  children,
  className,
  hoverLift = false,
  delay = 0,
  ...props
}: GlassBoxProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.35, delay, ease: easeSmooth }}
      whileHover={hoverLift ? { y: -4, transition: { duration: 0.2, ease: 'easeOut' } } : undefined}
      className={cn(hoverLift ? 'glass-box-hover' : 'glass-box', className)}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function StaggerGrid({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.06,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
  hoverLift = false,
}: {
  children: ReactNode;
  className?: string;
  hoverLift?: boolean;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 14, scale: 0.98 },
        visible: {
          opacity: 1,
          y: 0,
          scale: 1,
          transition: { duration: 0.32, ease: easeSmooth },
        },
      }}
      whileHover={hoverLift ? { y: -3, transition: { duration: 0.18 } } : undefined}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedNumber({ value, duration = 650 }: { value: number; duration?: number }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const target = Number.isFinite(value) ? value : 0;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(target * eased));
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return <span className="tabular-nums">{display}</span>;
}
