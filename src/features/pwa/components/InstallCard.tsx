import { Download, Share, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { iosGuideDue, isIos, isStandalone, snoozeIosGuide, useInstallPrompt } from "../install";

/**
 * Brand / creator home. Chrome & Edge: "Install app" button. iPhone/iPad Safari (no install prompt
 * exists): "Tap Share → Add to Home Screen", hidden for 14 days when dismissed.
 */
export function InstallCard() {
  const install = useInstallPrompt();
  const [showGuide, setShowGuide] = useState(() => isIos() && !isStandalone() && iosGuideDue());

  if (install) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-border bg-surface p-4">
        <Download aria-hidden="true" className="size-5 shrink-0 text-muted" />
        <p className="flex-1 text-sm">Install Mira on this device for one-tap access.</p>
        <Button size="sm" onClick={() => install()}>
          Install app
        </Button>
      </div>
    );
  }
  if (!showGuide) return null;
  return (
    <div className="flex items-start gap-3 rounded-xl border border-dashed border-border bg-surface p-4">
      <Share aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted" />
      <p className="flex-1 text-sm">
        Add Mira to your home screen: tap <b className="font-semibold">Share</b>, then{" "}
        <b className="font-semibold">Add to Home Screen</b>.
      </p>
      <IconButton
        aria-label="Dismiss"
        onClick={() => {
          snoozeIosGuide();
          setShowGuide(false);
        }}
      >
        <X aria-hidden="true" className="size-4" />
      </IconButton>
    </div>
  );
}
