import { Avatar } from "@/components/ui/Avatar";
import type { Brand } from "../api";

export function BrandLogo({
  brand,
  size = "md",
}: {
  brand: Pick<Brand, "name" | "logo_url">;
  size?: "md" | "lg";
}) {
  if (!brand.logo_url) return <Avatar name={brand.name} size={size} shape="square" />;
  return (
    <img
      src={brand.logo_url}
      alt=""
      loading="lazy"
      className={
        size === "lg"
          ? "size-14 shrink-0 rounded-md object-cover"
          : "size-9 shrink-0 rounded-md object-cover"
      }
    />
  );
}
