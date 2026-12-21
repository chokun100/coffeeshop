export function parsePaymentMethods(raw?: string | null): string[] {
  if (!raw || !raw.trim()) return ["Cash", "Card", "PromptPay QR"];
  const list = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return list.length > 0 ? list : ["Cash"];
}

export function formatMoney(amount: number, currency = "THB"): string {
  const locale = currency === "THB" ? "th-TH" : currency === "JPY" ? "ja-JP" : "en-US";
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: currency === "JPY" ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function calculateTax(
  amount: number,
  taxRatePercent: number,
  taxInclusive: boolean,
): { subtotal: number; tax: number; total: number } {
  const rate = Math.max(0, taxRatePercent) / 100;
  if (rate === 0) {
    return { subtotal: amount, tax: 0, total: amount };
  }
  if (taxInclusive) {
    const subtotal = amount / (1 + rate);
    const tax = amount - subtotal;
    return { subtotal, tax, total: amount };
  }
  const tax = amount * rate;
  return { subtotal: amount, tax, total: amount + tax };
}
