import { Badge } from "./Chip";
import { STATUS_TONES, statusLabel, type Status } from "./status";

/** `label` overrides the default text (e.g. brand-facing wording). */
export function StatusBadge({ status, label }: { status: Status; label?: string }) {
  return <Badge tone={STATUS_TONES[status]}>{label ?? statusLabel(status)}</Badge>;
}
