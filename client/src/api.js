const TOKEN_KEY = 'expenseflow-token';

export function getSavedToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function saveToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

/**
 * Shared fetch wrapper that attaches the JWT token and normalizes API errors.
 */
async function request(path, options = {}) {
  const token = getSavedToken();
  const headers = { ...(options.headers || {}) };

  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(path, { ...options, headers });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || 'Request failed.');
    err.status = response.status;
    throw err;
  }
  return data;
}

export function registerUser(payload) {
  return request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginUser(payload) {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginDemoUser() {
  return request('/api/auth/demo', { method: 'POST' });
}

export function fetchCurrentUser() {
  return request('/api/auth/me');
}

export function updateProfile(name) {
  return request('/api/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  });
}

export function requestPasswordReset(email) {
  return request('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function resetPassword(payload) {
  return request('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchTransactions(filters = {}, month = 'all') {
  const params = new URLSearchParams();
  if (month && month !== 'all') {
    params.set('month', month);
  }
  if (filters.type && filters.type !== 'all') {
    params.set('type', filters.type);
  }
  if (filters.category && filters.category !== 'all') {
    params.set('category', filters.category);
  }
  const query = params.toString();
  return request(`/api/transactions${query ? `?${query}` : ''}`);
}

export function fetchSummary(month = 'all') {
  const query = month && month !== 'all' ? `?month=${encodeURIComponent(month)}` : '';
  return request(`/api/summary${query}`);
}

export function createTransaction(payload) {
  return request('/api/transactions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateTransaction(id, payload) {
  return request(`/api/transactions/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteTransaction(id) {
  return request(`/api/transactions/${id}`, {
    method: 'DELETE',
  });
}

export function applyRecurringTransactions(month) {
  return request('/api/transactions/apply-recurring', {
    method: 'POST',
    body: JSON.stringify({ month }),
  });
}

export function importTransactionsBatch(rows) {
  return request('/api/transactions/import', {
    method: 'POST',
    body: JSON.stringify({ rows }),
  });
}

export function fetchBudgets(month) {
  return request(`/api/budgets?month=${encodeURIComponent(month)}`);
}

export function saveBudget(payload) {
  return request('/api/budgets', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deleteBudget(id) {
  return request(`/api/budgets/${id}`, {
    method: 'DELETE',
  });
}

export function fetchGoals() {
  return request('/api/goals');
}

export function createGoal(payload) {
  return request('/api/goals', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function contributeToGoal(id, amount) {
  return request(`/api/goals/${id}/contribute`, {
    method: 'PATCH',
    body: JSON.stringify({ amount }),
  });
}

export function deleteGoal(id) {
  return request(`/api/goals/${id}`, {
    method: 'DELETE',
  });
}
