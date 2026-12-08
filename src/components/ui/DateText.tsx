import { formatDate, formatRelative } from "@/lib/format";

/** `value` is an ISO date or timestamp. */
export function DateText({ value, relative }: { value: string; relative?: boolean }) {
  return <time dateTime={value}>{relative ? formatRelative(value) : formatDate(value)}</time>;
}
