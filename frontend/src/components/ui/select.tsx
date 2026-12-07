import * as React from 'react';
import { cn } from '../../lib/utils';

export type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement>;

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'flex h-10 w-full rounded-xl border border-white/55 bg-white/45 backdrop-blur-sm px-3 py-2 text-sm text-[#1F1A1C] transition-colors duration-150 focus-visible:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5C162E] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/20 dark:bg-white/10 dark:text-[#F7F2F0] dark:focus-visible:bg-white/15 dark:focus-visible:ring-[#F2C6D2] [&_option]:bg-white [&_option]:text-[#1F1A1C] dark:[&_option]:bg-[#2B1418] dark:[&_option]:text-[#F7F2F0]',
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
);
Select.displayName = 'Select';

export { Select };
