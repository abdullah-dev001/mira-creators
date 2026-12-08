import { format, formatDistanceToNowStrict, isSameYear, parseISO } from "date-fns";

// en-IN gives South Asian grouping (1,20,000); current ICU data groups en-PK in thousands.
const rupees = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

/** Whole rupees, e.g. 120000 → "PKR 1,20,000". */
export function formatPKR(amount: number) {
  return `PKR ${rupees.format(amount)}`;
}

/** Short form for stat cards: 96000 → "PKR 96k", 140000 → "PKR 1.4L". */
export function formatPKRCompact(amount: number) {
  const size = Math.abs(amount);
  if (size >= 1_00_00_000) return `PKR ${oneDecimal.format(amount / 1_00_00_000)}Cr`;
  if (size >= 1_00_000) return `PKR ${oneDecimal.format(amount / 1_00_000)}L`;
  if (size >= 1_000) return `PKR ${oneDecimal.format(amount / 1_000)}k`;
  return formatPKR(amount);
}

const toDate = (value: string | Date) => (typeof value === "string" ? parseISO(value) : value);

/** "14 Dec", or "14 Dec 2027" when it is not this year. */
export function formatDate(value: string | Date, now = new Date()) {
  const date = toDate(value);
  return format(date, isSameYear(date, now) ? "d MMM" : "d MMM yyyy");
}

/** "3 hours ago", "in 2 days". */
export function formatRelative(value: string | Date) {
  return formatDistanceToNowStrict(toDate(value), { addSuffix: true });
}
