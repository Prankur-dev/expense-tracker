export const CATEGORIES = [
  'Food',
  'Rent',
  'Transport',
  'Utilities',
  'Entertainment',
  'Shopping',
  'Salary',
  'Freelance',
  'Other',
];

export function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}
