import { cn } from "@/lib/cn";

type BrandVariant = "primary" | "secondary" | "ghost" | "blush" | "outline-blush";
/** Theme-aware variants for the logged-in area. */
type AppVariant = "solid" | "outline" | "quiet" | "danger";
export type Variant = BrandVariant | AppVariant;
export type Size = "sm" | "md" | "lg";

const variants: Record<BrandVariant, string> = {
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

const appVariants: Record<AppVariant, string> = {
  solid: "bg-primary text-primary-fg hover:brightness-110",
  outline: "border border-border text-muted hover:bg-inset hover:text-text",
  quiet: "text-accent hover:bg-inset",
  danger: "border border-danger text-danger hover:bg-danger/10",
};

// 44px touch targets on phones; "sm" tightens to 36px from 640px up.
const appSizes: Record<Size, string> = {
  sm: "h-11 px-3.5 text-[13px] rounded-sm sm:h-9",
  md: "h-11 px-4 text-sm rounded-md",
  lg: "h-[52px] px-5 text-[15px] rounded-md",
};

const isAppVariant = (variant: Variant): variant is AppVariant => variant in appVariants;

export type CommonProps = { variant?: Variant; size?: Size; className?: string };

export function buttonClasses({ variant = "primary", size = "md", className }: CommonProps = {}) {
  if (isAppVariant(variant)) {
    return cn(
      "inline-flex cursor-pointer items-center justify-center gap-2 font-bold whitespace-nowrap transition disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none",
      appVariants[variant],
      appSizes[size],
      className,
    );
  }
  return cn(
    "inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-pop active:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
    variants[variant],
    sizes[size],
    className,
  );
}
