import type { ReactNode } from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { cn } from '../../lib/utils';
import { easeSmooth } from '../../lib/motion';

export function AmbientBackdrop({ variant = 'default' }: { variant?: 'default' | 'portal' }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
    >
      <motion.div
        animate={{
          x: [0, 42, -22, 0],
          y: [0, -32, 24, 0],
          scale: [1, 1.1, 0.95, 1],
        }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        className={cn(
          'absolute -top-32 -left-24 rounded-full blur-3xl',
          variant === 'portal' ? 'h-96 w-96' : 'h-[30rem] w-[30rem]',
          'bg-gradient-to-br from-[#38BDF8]/30 via-[#8B5CF6]/25 to-[#EC4899]/25 dark:from-[#38BDF8]/25 dark:via-[#8B5CF6]/25 dark:to-[#EC4899]/20'
        )}
      />
      <motion.div
        animate={{
          x: [0, -44, 28, 0],
          y: [0, 36, -24, 0],
          scale: [1, 0.93, 1.1, 1],
        }}
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
        className={cn(
          'absolute top-1/4 -right-28 rounded-full blur-3xl',
          variant === 'portal' ? 'h-80 w-80' : 'h-[28rem] w-[28rem]',
          'bg-gradient-to-tr from-[#F59E0B]/30 via-[#EC4899]/25 to-[#A855F7]/25 dark:from-[#F59E0B]/20 dark:via-[#EC4899]/20 dark:to-[#A855F7]/20'
        )}
      />
      <motion.div
        animate={{
          x: [0, 28, -32, 0],
          y: [0, -24, 30, 0],
          scale: [1, 1.08, 0.94, 1],
        }}
        transition={{ duration: 25, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-32 left-1/3 h-80 w-80 rounded-full bg-gradient-to-r from-[#10B981]/25 via-[#2DD4BF]/25 to-[#6366F1]/25 blur-3xl dark:from-[#10B981]/20 dark:via-[#2DD4BF]/15 dark:to-[#6366F1]/20"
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
