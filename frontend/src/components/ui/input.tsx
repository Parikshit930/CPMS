import * as React from 'react';
import { cn } from '../../lib/utils';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn(
        'flex h-10 w-full rounded-xl border border-white/55 bg-white/45 backdrop-blur-sm px-3 py-2 text-sm text-[#1F1A1C] ring-offset-background transition-colors duration-150 file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-[#6E6266] focus-visible:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5C162E] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/20 dark:bg-white/10 dark:text-[#F7F2F0] dark:placeholder:text-[#C4B2B8] dark:focus-visible:bg-white/15 dark:focus-visible:ring-[#F2C6D2]',
        className
      )}
      ref={ref}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export { Input };
