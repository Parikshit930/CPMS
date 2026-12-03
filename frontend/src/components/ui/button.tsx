import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-lg font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97]',
  {
    variants: {
      variant: {
        default:
          'bg-[#0B1F3A] text-white shadow hover:bg-[#1F314D] dark:bg-[#B5C7EA] dark:text-[#0B1F3A] dark:hover:bg-[#cddbf2]',
        accent:
          'bg-[#805600] text-white shadow hover:bg-[#6b4700] dark:bg-[#F7BC62] dark:text-[#442C00] dark:hover:bg-[#f9ca80]',
        destructive: 'bg-destructive text-white shadow hover:opacity-90',
        outline:
          'border-2 border-[#0B1F3A] bg-transparent text-[#0B1F3A] hover:bg-[#0B1F3A]/10 dark:border-[#B5C7EA] dark:text-[#B5C7EA] dark:hover:bg-[#B5C7EA]/10',
        ghost:
          'text-[#1B1C1A] hover:bg-[#EFEEEB] dark:text-[#E4E2DF] dark:hover:bg-[#2A2A28]',
        link: 'text-[#805600] dark:text-[#F7BC62] underline-offset-4 hover:underline',
      },
      size: {
        sm: 'h-9 px-3 text-sm',
        default: 'h-10 px-4 py-2',
        lg: 'h-11 px-6 text-base',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      className={cn(buttonVariants({ variant, size, className }))}
      ref={ref}
      {...props}
    />
  )
);
Button.displayName = 'Button';

export { Button, buttonVariants };
