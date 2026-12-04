import * as React from 'react';
import { cn } from '../../lib/utils';

const Card = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      'rounded-2xl sm:rounded-3xl border border-white/85 bg-white/90 md:bg-white/75 md:backdrop-blur-md text-[#1E1B4B] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.9),0_10px_28px_-10px_rgba(79,70,229,0.11)] transition-[transform,box-shadow,border-color] duration-200 ease-out md:hover:border-[#8B5CF6]/40 md:hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,1),0_16px_38px_-12px_rgba(139,92,246,0.18)] dark:border-white/[0.14] dark:bg-[#19152B]/90 md:dark:bg-[#19152B]/75 dark:text-[#F3E8FF] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12),0_14px_34px_-12px_rgba(0,0,0,0.48)] md:dark:hover:border-[#F472B6]/40',
      className
    )}
    {...props}
  />
));
Card.displayName = 'Card';

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('flex flex-col space-y-1.5 p-6', className)}
    {...props}
  />
));
CardHeader.displayName = 'CardHeader';

const CardTitle = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn('font-heading text-xl font-semibold', className)}
    {...props}
  />
));
CardTitle.displayName = 'CardTitle';

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('p-6 pt-0', className)} {...props} />
));
CardContent.displayName = 'CardContent';

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('flex items-center p-6 pt-0', className)}
    {...props}
  />
));
CardFooter.displayName = 'CardFooter';

export { Card, CardHeader, CardTitle, CardContent, CardFooter };
