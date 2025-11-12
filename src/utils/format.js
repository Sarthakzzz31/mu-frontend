import { format, parseISO } from 'date-fns';

export function formatDate(value, fallback = '—') {
  if (!value) return fallback;
  try {
    return format(parseISO(value), 'dd MMM yyyy');
  } catch (_) {
    return fallback;
  }
}

export function formatCurrency(amount, currency = 'INR') {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—';
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(Number(amount));
}

export function formatNumber(value, options = {}) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('en-IN', options).format(Number(value));
}

export function toDateInputValue(date = new Date()) {
  return format(date, 'yyyy-MM-dd');
}

export function sumBy(collection, iteratee) {
  return collection.reduce((acc, item) => acc + Number(iteratee(item) || 0), 0);
}


