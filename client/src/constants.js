export const CATEGORY_META = {
  Food: { color: '#f59e0b', short: 'FD' },
  Rent: { color: '#818cf8', short: 'RN' },
  Transport: { color: '#06b6d4', short: 'TR' },
  Utilities: { color: '#a855f7', short: 'UT' },
  Entertainment: { color: '#ec4899', short: 'EN' },
  Shopping: { color: '#fb7185', short: 'SH' },
  Salary: { color: '#10b981', short: 'SL' },
  Freelance: { color: '#14b8a6', short: 'FR' },
  Other: { color: '#94a3b8', short: 'OT' },
};

export const CATEGORIES = Object.keys(CATEGORY_META);

export function getCategoryMeta(category) {
  return CATEGORY_META[category] || CATEGORY_META.Other;
}

export function formatCurrency(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}
