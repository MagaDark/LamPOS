export function toCents(value: number | string): number {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      return 0;
    }
    const sign = value < 0 ? -1 : 1;
    const absolute = Math.abs(value);
    return Math.round((absolute + Number.EPSILON) * 100) * sign;
  }
  const raw = value.trim();
  if (raw.length === 0) {
    return 0;
  }
  const negative = raw.startsWith("-");
  const normalized = negative ? raw.slice(1) : raw;
  const [wholePart, fracPart = ""] = normalized.split(".");
  const whole = parseInt(wholePart || "0", 10);
  const frac = (fracPart + "00").slice(0, 2);
  const cents = whole * 100 + parseInt(frac, 10);
  return negative ? -cents : cents;
}

export function fromCents(value: number | string): number {
  const cents = typeof value === "string" ? parseInt(value, 10) : value;
  if (!Number.isFinite(cents)) {
    return 0;
  }
  return Number((cents / 100).toFixed(2));
}
