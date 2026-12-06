import { cn } from "@/lib/cn";

export type Variant = "primary" | "secondary" | "ghost" | "blush" | "outline-blush";
export type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-aubergine text-cream hover:bg-charcoal",
  secondary: "border-[1.5px] border-aubergine text-aubergine hover:bg-aubergine hover:text-cream",
  ghost: "text-aubergine hover:bg-blush/50",
  blush: "bg-blush text-aubergine hover:bg-cream",
  "outline-blush": "border-[1.5px] border-blush text-blush hover:bg-blush hover:text-aubergine",
};

const sizes: Record<Size, string> = {
  sm: "min-h-11 px-4 text-[15px] rounded-md",
  md: "min-h-12 px-5 text-[15px] rounded-lg",
  lg: "min-h-[52px] px-[26px] text-base rounded-lg",
};

export type CommonProps = { variant?: Variant; size?: Size; className?: string };

export function buttonClasses({ variant = "primary", size = "md", className }: CommonProps = {}) {
  return cn(
    "inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-pop active:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
    variants[variant],
    sizes[size],
    className,
  );
}
