export const CURRENCY = 'LKR';

export function formatMoney(value: number | string) {
  const n = Number(value);
  const amount = Number.isFinite(n) ? n.toFixed(2) : '0.00';
  return `${CURRENCY} ${amount}`;
}

export function formatAmount(value: number | string) {
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(2) : '0.00';
}
