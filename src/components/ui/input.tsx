import * as React from "react";
import { cn } from "../../lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      ref={ref}
      className={cn(
        "flex h-9 w-full rounded-lg border border-line bg-elevated px-3 py-1.5 text-[13.5px] text-main transition-colors placeholder:text-muted focus:border-line-strong focus:outline-none disabled:cursor-not-allowed disabled:opacity-45",
        className
      )}
      {...props}
    />
  );
});
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      className={cn(
        "flex w-full rounded-lg border border-line bg-elevated px-3.5 py-2.5 text-[13.5px] text-main transition-colors placeholder:text-muted focus:border-line-strong focus:outline-none disabled:cursor-not-allowed disabled:opacity-45",
        className
      )}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";
