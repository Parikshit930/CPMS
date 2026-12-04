import * as React from 'react';
import { cn } from '../../lib/utils';

export type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement>;

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'flex h-10 w-full rounded-lg border border-[#C4C6CE]/80 bg-white/90 md:bg-white/75 px-3 py-2 text-sm text-[#1B1C1A] transition-colors duration-150 focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:bg-[#131412]/85 md:dark:bg-[#131412]/70 dark:text-[#E4E2DF] dark:focus-visible:bg-[#1B1C1A] dark:focus-visible:ring-[#A78BFA]',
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
