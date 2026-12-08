import { Badge } from "./Chip";
import { STATUS_TONES, statusLabel, type Status } from "./status";

export function StatusBadge({ status }: { status: Status }) {
  return <Badge tone={STATUS_TONES[status]}>{statusLabel(status)}</Badge>;
}
