import * as React from 'react';
import { cn } from '../../lib/utils';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn(
        'flex h-10 w-full rounded-lg border border-[#C4C6CE] bg-white px-3 py-2 text-sm text-[#1B1C1A] ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-[#75777E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1F3A] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#44474D] dark:bg-[#131412] dark:text-[#E4E2DF] dark:placeholder:text-[#8E9098] dark:focus-visible:ring-[#B5C7EA]',
        className
      )}
      ref={ref}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export { Input };
