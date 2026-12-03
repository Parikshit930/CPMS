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
          x: [0, 36, -18, 0],
          y: [0, -28, 20, 0],
          scale: [1, 1.08, 0.96, 1],
        }}
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
        className={cn(
          'absolute -top-32 -left-24 rounded-full blur-3xl',
          variant === 'portal' ? 'h-96 w-96' : 'h-[28rem] w-[28rem]',
          'bg-[#0B1F3A]/[0.08] dark:bg-[#B5C7EA]/[0.09]'
        )}
      />
      <motion.div
        animate={{
          x: [0, -40, 24, 0],
          y: [0, 32, -22, 0],
          scale: [1, 0.94, 1.07, 1],
        }}
        transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut' }}
        className={cn(
          'absolute top-1/4 -right-28 rounded-full blur-3xl',
          variant === 'portal' ? 'h-80 w-80' : 'h-[26rem] w-[26rem]',
          'bg-[#805600]/[0.09] dark:bg-[#F7BC62]/[0.08]'
        )}
      />
      <motion.div
        animate={{
          x: [0, 24, -30, 0],
          y: [0, -20, 28, 0],
          scale: [1, 1.05, 0.95, 1],
        }}
        transition={{ duration: 30, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-32 left-1/3 h-80 w-80 rounded-full bg-[#146C43]/[0.06] blur-3xl dark:bg-[#B5C7EA]/[0.06]"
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
