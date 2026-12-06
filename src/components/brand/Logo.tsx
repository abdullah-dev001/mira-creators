import { cn } from "@/lib/cn";
import horizontalAubergine from "@/assets/logo/mira-logo-horizontal-aubergine.svg";
import horizontalCream from "@/assets/logo/mira-logo-horizontal-cream.svg";
import stackedAubergine from "@/assets/logo/mira-logo-stacked-aubergine.svg";
import stackedBlush from "@/assets/logo/mira-logo-stacked-blush.svg";
import stackedCream from "@/assets/logo/mira-logo-stacked-cream.svg";
import wordmarkAubergine from "@/assets/logo/mira-wordmark-aubergine.svg";
import wordmarkBlush from "@/assets/logo/mira-wordmark-blush-dot.svg";
import wordmarkCream from "@/assets/logo/mira-wordmark-cream.svg";

type Variant = "stacked" | "horizontal" | "wordmark";
type Tone = "aubergine" | "cream" | "blush";

const sources: Record<Variant, Record<Tone, string>> = {
  stacked: { aubergine: stackedAubergine, cream: stackedCream, blush: stackedBlush },
  horizontal: { aubergine: horizontalAubergine, cream: horizontalCream, blush: horizontalCream },
  wordmark: { aubergine: wordmarkAubergine, cream: wordmarkCream, blush: wordmarkBlush },
};

// Intrinsic sizes of the SVG files (they include ~22 units of padding on each side).
const dimensions: Record<Variant, [number, number]> = {
  stacked: [289, 151],
  horizontal: [493, 121],
  wordmark: [281, 113],
};

type Props = { variant?: Variant; tone?: Tone; className?: string };

/** The SVG files carry built-in padding; negative margins cancel it so the mark aligns with text. */
export function Logo({ variant = "stacked", tone = "aubergine", className }: Props) {
  const [width, height] = dimensions[variant];
  return (
    <img
      src={sources[variant][tone]}
      width={width}
      height={height}
      alt="Mira Creators"
      className={cn("block h-auto", className)}
    />
  );
}
