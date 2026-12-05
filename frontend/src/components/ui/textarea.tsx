import * as React from 'react';
import { cn } from '../../lib/utils';

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[80px] w-full rounded-xl border border-[#8C2345]/20 bg-white/85 px-3 py-2 text-sm text-[#1F1A1C] transition-colors duration-150 placeholder:text-[#6E6266] focus-visible:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5C162E] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:bg-[#190F13]/85 dark:text-[#F7F2F0] dark:placeholder:text-[#9E8E93] dark:focus-visible:bg-[#24161B] dark:focus-visible:ring-[#B8526B]',
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = 'Textarea';

export { Textarea };
