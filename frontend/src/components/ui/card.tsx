import * as React from 'react';
import { cn } from '../../lib/utils';

const Card = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      'rounded-2xl sm:rounded-3xl border border-white/75 bg-[#FBF7F5]/90 md:bg-[#FBF7F5]/80 md:backdrop-blur-md text-[#1F1A1C] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.9),0_14px_34px_-12px_rgba(92,22,46,0.12)] transition-[transform,box-shadow,border-color] duration-200 ease-out md:hover:border-[#8C2345]/35 md:hover:shadow-[inset_0_1px_0_0_rgba(255,255,255,1),0_18px_40px_-12px_rgba(92,22,46,0.18)] dark:border-white/[0.12] dark:bg-[#24161B]/90 md:dark:bg-[#24161B]/80 dark:text-[#F7F2F0] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.10),0_16px_36px_-12px_rgba(0,0,0,0.55)] md:dark:hover:border-[#E06C75]/40',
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
