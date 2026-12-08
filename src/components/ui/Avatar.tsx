import { cn } from "@/lib/cn";

const sizes = { sm: "size-7 text-[11px]", md: "size-9 text-[13px]", lg: "size-14 text-lg" };

type Props = { name: string; size?: keyof typeof sizes; shape?: "circle" | "square" };

export function Avatar({ name, size = "md", shape = "circle" }: Props) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
  return (
    <span
      role="img"
      aria-label={name}
      className={cn(
        "inline-grid shrink-0 place-items-center bg-avatar font-bold text-avatar-fg",
        shape === "circle" ? "rounded-full" : "rounded-md",
        sizes[size],
      )}
    >
      {initials}
    </span>
  );
}
