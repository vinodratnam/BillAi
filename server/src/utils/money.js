/**
 * Deterministic monetary helpers using integer cents to avoid floating-point drift.
 */

export function toCents(amount) {
  if (typeof amount !== 'number' || Number.isNaN(amount)) {
    throw new TypeError(`Invalid monetary amount: ${amount}`);
  }
  return Math.round(amount * 100);
}

export function fromCents(cents) {
  return Number((cents / 100).toFixed(2));
}

export function formatUSD(cents) {
  const sign = cents < 0 ? '-' : '';
  return `${sign}$${(Math.abs(cents) / 100).toFixed(2)}`;
}

/**
 * Computes line total in integer cents from quantity and unit price in cents.
 */
export function computeLineTotalCents(quantity, unitPriceCents) {
  return Math.round(quantity * unitPriceCents);
}
