import { cva } from 'class-variance-authority';

export const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-lg font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97]',
  {
    variants: {
      variant: {
        default:
          'bg-gradient-to-r from-[#4F46E5] via-[#7C3AED] to-[#EC4899] text-white shadow-md hover:opacity-95 hover:shadow-lg dark:from-[#6366F1] dark:via-[#8B5CF6] dark:to-[#EC4899]',
        accent:
          'bg-gradient-to-r from-[#F59E0B] via-[#F97316] to-[#EC4899] text-white shadow-md hover:opacity-95 hover:shadow-lg',
        destructive: 'bg-gradient-to-r from-[#EF4444] to-[#EC4899] text-white shadow hover:opacity-90',
        outline:
          'border-2 border-[#7C3AED]/60 bg-white/50 backdrop-blur-sm text-[#4F46E5] hover:bg-[#7C3AED]/10 dark:border-[#A78BFA]/60 dark:bg-white/5 dark:text-[#C4B5FD] dark:hover:bg-[#A78BFA]/15',
        ghost:
          'text-[#1E1B4B] hover:bg-[#8B5CF6]/10 dark:text-[#F3E8FF] dark:hover:bg-white/10',
        link: 'text-[#7C3AED] dark:text-[#F472B6] underline-offset-4 hover:underline',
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
