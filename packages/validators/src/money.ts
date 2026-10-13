const formatter = new Intl.NumberFormat("en-BD", {
  style: "currency",
  currency: "BDT",
  currencyDisplay: "narrowSymbol",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 12345 → "৳123.45" */
export function formatMoney(minor: number): string {
  return formatter.format(minor / 100);
}

/** "123.45" or 123.45 → 12345. Returns NaN for input that isn't a number. */
export function toMinor(major: number | string): number {
  const value = typeof major === "string" ? Number(major.trim()) : major;
  return Number.isFinite(value) ? Math.round(value * 100) : Number.NaN;
}

/** 12345 → 123.45 */
export function toMajor(minor: number): number {
  return minor / 100;
}

/** The price a customer actually pays. */
export function effectivePriceMinor(product: {
  priceMinor: number;
  salePriceMinor: number | null;
}): number {
  return product.salePriceMinor ?? product.priceMinor;
}
