import * as React from 'react';
import { cn } from '../../lib/utils';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn(
        'flex h-10 w-full rounded-lg border border-[#C4C6CE]/80 bg-white/90 md:bg-white/75 px-3 py-2 text-sm text-[#1B1C1A] ring-offset-background transition-colors duration-150 file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-[#75777E] focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:bg-[#131412]/85 md:dark:bg-[#131412]/70 dark:text-[#E4E2DF] dark:placeholder:text-[#8E9098] dark:focus-visible:bg-[#1B1C1A] dark:focus-visible:ring-[#A78BFA]',
        className
      )}
      ref={ref}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export { Input };
