import * as React from 'react';
import { cn } from '../../lib/utils';

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[80px] w-full rounded-xl border border-white/55 bg-white/45 backdrop-blur-sm px-3 py-2 text-sm text-[#1F1A1C] transition-colors duration-150 placeholder:text-[#6E6266] focus-visible:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5C162E] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/20 dark:bg-white/10 dark:text-[#F7F2F0] dark:placeholder:text-[#C4B2B8] dark:focus-visible:bg-white/15 dark:focus-visible:ring-[#F2C6D2]',
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = 'Textarea';

export { Textarea };
