import { sumBy } from './format';

export function computeBillTotals(lines, cgstPercent, sgstPercent) {
  const subtotal = sumBy(lines, (line) => Number(line.unit_price || 0) * Number(line.quantity || 0));
  const cgstAmount = (subtotal * Number(cgstPercent || 0)) / 100;
  const sgstAmount = (subtotal * Number(sgstPercent || 0)) / 100;
  const total = subtotal + cgstAmount + sgstAmount;
  return {
    subtotal: round(subtotal),
    cgst_amount: round(cgstAmount),
    sgst_amount: round(sgstAmount),
    total: round(total),
  };
}

export function round(value, decimals = 2) {
  const pow = 10 ** decimals;
  return Math.round((Number(value) + Number.EPSILON) * pow) / pow;
}


