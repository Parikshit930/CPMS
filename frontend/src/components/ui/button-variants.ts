import { cva } from 'class-variance-authority';

export const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-lg font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97]',
  {
    variants: {
      variant: {
        default:
          'bg-gradient-to-r from-[#5C162E] to-[#8C2345] text-white shadow-md hover:opacity-95 hover:shadow-lg dark:from-[#8C2345] dark:to-[#B8526B]',
        accent:
          'bg-gradient-to-r from-[#8C2345] to-[#B8526B] text-white shadow-md hover:opacity-95 hover:shadow-lg',
        destructive: 'bg-gradient-to-r from-[#BA1A1A] to-[#8C2345] text-white shadow hover:opacity-90',
        outline:
          'border border-[#5C162E]/35 bg-white/70 backdrop-blur-sm text-[#5C162E] hover:bg-[#5C162E]/10 dark:border-[#F2C6D2]/35 dark:bg-white/5 dark:text-[#F2C6D2] dark:hover:bg-white/10',
        ghost:
          'text-[#1F1A1C] hover:bg-[#5C162E]/10 dark:text-[#F7F2F0] dark:hover:bg-white/10',
        link: 'text-[#8C2345] dark:text-[#F2C6D2] underline-offset-4 hover:underline',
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
