export function formatPkr(cents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "PKR", maximumFractionDigits: 2 }).format(Math.max(0, cents) / 100);
}
