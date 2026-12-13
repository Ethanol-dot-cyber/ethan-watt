const whole = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 });

export const money = (n: number) => (Number.isInteger(n) ? whole.format(n) : exact.format(n));

export const moneyRange = (low: number, high: number) =>
  low === high ? money(low) : `${money(low)}–${money(high)}`;

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
