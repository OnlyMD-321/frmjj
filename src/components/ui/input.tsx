import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "flex h-10 w-full rounded-md border border-frmjj-gold/30 bg-cream px-3 py-2 text-sm text-frmjj-greenink shadow-sm transition-colors placeholder:text-neutral-400 hover:border-frmjj-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-frmjj-green focus-visible:ring-offset-1 disabled:opacity-50",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";

export const Label = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(({ className, ...props }, ref) => (
  <label ref={ref} className={cn("mb-1 block text-sm font-medium", className)} {...props} />
));
Label.displayName = "Label";
