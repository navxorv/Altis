import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-[13px] font-medium transition-colors duration-100 focus-visible:outline-1 focus-visible:outline-white/40 disabled:pointer-events-none disabled:opacity-40 cursor-pointer select-none",
  {
    variants: {
      variant: {
        default:
          "border border-line bg-elevated text-main hover:border-line-strong hover:bg-active",
        primary:
          "border border-transparent bg-[#ececef] text-[#111112] font-semibold hover:bg-white active:bg-[#d8d8dc]",
        secondary:
          "border border-line bg-panel text-main hover:border-line-strong hover:bg-elevated",
        ghost:
          "border border-transparent text-dim hover:bg-elevated hover:text-main",
        outline:
          "border border-line bg-transparent text-dim hover:border-line-strong hover:bg-elevated hover:text-main",
        destructive:
          "border border-line bg-transparent text-[#e07a7a] hover:border-bad/40 hover:bg-bad/10 hover:text-bad",
      },
      size: {
        xs: "h-7 px-2.5 text-xs rounded-md",
        sm: "h-8 px-3 text-[13px]",
        default: "h-9 px-3.5 text-[13px]",
        lg: "h-10 px-4 text-sm",
        icon: "h-9 w-9 p-0",
        "icon-sm": "h-8 w-8 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { buttonVariants };
