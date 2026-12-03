import * as React from 'react';
import { cn } from '../../lib/utils';

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[80px] w-full rounded-lg border border-[#C4C6CE]/80 bg-white/75 backdrop-blur-sm px-3 py-2 text-sm text-[#1B1C1A] transition-all duration-200 placeholder:text-[#75777E] focus-visible:bg-white/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B1F3A] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:bg-[#131412]/70 dark:text-[#E4E2DF] dark:placeholder:text-[#8E9098] dark:focus-visible:bg-[#1B1C1A]/90 dark:focus-visible:ring-[#B5C7EA]',
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = 'Textarea';

export { Textarea };
