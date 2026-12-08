const pkr = new Intl.NumberFormat("en-PK", { maximumFractionDigits: 0 });

/** Whole rupees, e.g. 150000 → "PKR 150,000". */
export function formatPKR(amount: number) {
  return `PKR ${pkr.format(amount)}`;
}
