import { Logo } from "@/components/brand/Logo";
import { cn } from "@/lib/cn";

/** The "M." tile, or the brand's initials once a brand name is known. */
export function BrandMark({ name, className }: { name?: string | null; className?: string }) {
  if (!name) {
    return <Logo variant="icon" tone="blush" className={cn("rounded-md", className)} />;
  }
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid aspect-square shrink-0 place-items-center rounded-md bg-logo-tile text-[15px] font-bold text-badge-fg",
        className,
      )}
    >
      {initials}
    </span>
  );
}

export function ManagedByMira({ full = false }: { full?: boolean }) {
  return (
    <>
      managed by <span className="font-serif font-bold">Mira.</span>
      {full && " Creators"}
    </>
  );
}
