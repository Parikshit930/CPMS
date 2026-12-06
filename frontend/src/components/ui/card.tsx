import * as React from 'react';
import { cn } from '../../lib/utils';

const Card = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      'ambient-box rounded-2xl sm:rounded-3xl border border-white/55 bg-white/40 md:bg-white/30 backdrop-blur-md text-[#1F1A1C] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.75),0_16px_38px_-12px_rgba(92,22,46,0.14)] transition-[transform,box-shadow,border-color,background-color] duration-200 ease-out transform-gpu md:hover:border-white/80 md:hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.9),0_20px_44px_-12px_rgba(92,22,46,0.20)] dark:border-white/20 dark:bg-[#5C162E]/25 md:dark:bg-[#5C162E]/20 dark:text-[#F7F2F0] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.15),0_16px_38px_-12px_rgba(0,0,0,0.45)] md:dark:hover:border-white/30',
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
