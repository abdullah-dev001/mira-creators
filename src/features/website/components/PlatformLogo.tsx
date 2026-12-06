import { siInstagram, siTiktok, siYoutube } from "simple-icons";
import type { CreatorPlatform } from "../content";

const icons = { instagram: siInstagram, tiktok: siTiktok, youtube: siYoutube };

export const PLATFORM_LABEL: Record<CreatorPlatform, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
};

export function PlatformLogo({
  platform,
  className,
}: {
  platform: CreatorPlatform;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className={className}>
      <path d={icons[platform].path} />
    </svg>
  );
}
