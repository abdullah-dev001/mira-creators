import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { fetchIdentityHits } from "../api";

type Pending = { hits: string[]; go: () => void };

/**
 * Before saving text a brand will see: warns (does not block) when it names a creator of the
 * project. `guard(texts, save)` runs `save` straight away when nothing matches.
 */
export function useIdentityGuard(projectId: string | null | undefined) {
  const [pending, setPending] = useState<Pending | null>(null);

  const guard = async (texts: (string | null | undefined)[], go: () => void) => {
    const list = texts.filter((t): t is string => Boolean(t?.trim()));
    if (!projectId || list.length === 0) return go();
    // The check is a helper; a failed check must not block the save.
    const hits = await fetchIdentityHits(projectId, list).catch(() => [] as string[]);
    if (hits.length === 0) return go();
    setPending({ hits, go });
  };

  const dialog = (
    <Dialog
      title="This text may name a creator"
      description="Brands must never see a creator's name or handle. Found:"
      open={pending !== null}
      onOpenChange={(open) => !open && setPending(null)}
    >
      <ul className="mt-2 flex flex-wrap gap-2">
        {pending?.hits.map((h) => (
          <li key={h} className="rounded-md bg-inset px-2 py-1 text-sm font-semibold">
            {h}
          </li>
        ))}
      </ul>
      <div className="mt-4 flex gap-3">
        <Button variant="solid" fullWidth onClick={() => setPending(null)}>
          Edit the text
        </Button>
        <Button
          variant="outline"
          fullWidth
          onClick={() => {
            const go = pending?.go;
            setPending(null);
            go?.();
          }}
        >
          Save anyway
        </Button>
      </div>
    </Dialog>
  );

  return { guard, dialog };
}
