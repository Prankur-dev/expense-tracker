/**
 * Helper functions for talking to our Express backend API.
 * Vite proxies '/api/...' to http://localhost:4000 during development.
 */

export async function fetchTransactions(filters = {}) {
  const params = new URLSearchParams();
  if (filters.type && filters.type !== 'all') {
    params.set('type', filters.type);
  }
  if (filters.category && filters.category !== 'all') {
    params.set('category', filters.category);
  }

  const query = params.toString();
  const response = await fetch(`/api/transactions${query ? `?${query}` : ''}`);
  if (!response.ok) {
    throw new Error('Failed to load transactions.');
  }
  return response.json();
}

export async function fetchSummary() {
  const response = await fetch('/api/summary');
  if (!response.ok) {
    throw new Error('Failed to load summary.');
  }
  return response.json();
}

export async function createTransaction(payload) {
  const response = await fetch('/api/transactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Failed to add transaction.');
  }
  return data;
}

export async function deleteTransaction(id) {
  const response = await fetch(`/api/transactions/${id}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error('Failed to delete transaction.');
  }
}
