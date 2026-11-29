import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11.5px] font-semibold leading-5", {
  variants: {
    variant: {
      default: "bg-pill text-ink",
      outline: "border border-line text-muted",
      good: "bg-good-bg text-good",
      warn: "bg-warn-bg text-warn",
      bad: "bg-bad-bg text-bad",
      muted: "bg-surface-2 text-muted",
    },
  },
  defaultVariants: { variant: "default" },
});

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
