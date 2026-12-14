import { useCallback, useEffect, useState } from 'react';
import {
  clearToken,
  createTransaction,
  deleteTransaction,
  fetchCurrentUser,
  fetchSummary,
  fetchTransactions,
  getSavedToken,
  saveToken,
} from './api.js';
import SummaryCards from './components/SummaryCards.jsx';
import TransactionForm from './components/TransactionForm.jsx';
import CategoryBreakdown from './components/CategoryBreakdown.jsx';
import TransactionList from './components/TransactionList.jsx';
import AuthForm from './components/AuthForm.jsx';
import { LogOutIcon, MoonIcon, SunIcon, WalletIcon } from './components/Icons.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(() => Boolean(getSavedToken()));
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState({
    totalIncome: 0,
    totalExpense: 0,
    balance: 0,
    byCategory: [],
  });
  const [filters, setFilters] = useState({ type: 'all', category: 'all' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [theme, setTheme] = useState(
    () => localStorage.getItem('expenseflow-theme') || 'dark'
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('expenseflow-theme', theme);
  }, [theme]);

  // On page load, verify any saved JWT token with /api/auth/me
  useEffect(() => {
    if (!getSavedToken()) {
      setAuthChecking(false);
      return;
    }

    fetchCurrentUser()
      .then((data) => setUser(data.user))
      .catch(() => {
        clearToken();
        setUser(null);
      })
      .finally(() => setAuthChecking(false));
  }, []);

  const handleLogout = useCallback(() => {
    clearToken();
    setUser(null);
    setTransactions([]);
    setSummary({ totalIncome: 0, totalExpense: 0, balance: 0, byCategory: [] });
    setError('');
  }, []);

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [txList, summaryData] = await Promise.all([
        fetchTransactions(filters),
        fetchSummary(),
      ]);
      setTransactions(txList);
      setSummary(summaryData);
    } catch (err) {
      if (err.status === 401) {
        handleLogout();
        return;
      }
      setError(err.message || 'Could not reach the backend server.');
    } finally {
      setLoading(false);
    }
  }, [filters, user, handleLogout]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  function handleAuthenticated({ token, user: nextUser }) {
    saveToken(token);
    setUser(nextUser);
  }

  async function handleAdd(payload) {
    await createTransaction(payload);
    await loadDashboard();
  }

  async function handleDelete(id) {
    setError('');
    try {
      await deleteTransaction(id);
      await loadDashboard();
    } catch (err) {
      if (err.status === 401) {
        handleLogout();
        return;
      }
      setError(err.message || 'Could not delete transaction.');
    }
  }

  if (authChecking) {
    return (
      <div className="auth-shell">
        <div className="empty-state">Checking your session...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container">
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="theme-toggle"
            onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
        </div>
        <AuthForm onAuthenticated={handleAuthenticated} />
      </div>
    );
  }

  return (
    <div className="container">
      <header className="navbar">
        <div className="brand">
          <div className="brand-logo" aria-hidden="true">
            <WalletIcon size={21} />
          </div>
          <div>
            <h1>ExpenseFlow</h1>
            <p>Welcome back, {user.name}</p>
          </div>
        </div>

        <div className="nav-actions">
          <span className={`status-pill ${error ? 'offline' : ''}`}>
            <span className="status-dot" />
            {error ? 'API Offline' : 'Live Sync'}
          </span>
          <button
            type="button"
            className="theme-toggle"
            onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
          <button
            type="button"
            className="theme-toggle"
            onClick={handleLogout}
          >
            <LogOutIcon />
            Log Out
          </button>
        </div>
      </header>

      {error && <div className="error-banner">{error}</div>}

      <SummaryCards summary={summary} transactionCount={transactions.length} />

      <div className="main-grid">
        <div className="stack">
          <TransactionForm onAdd={handleAdd} />
          <CategoryBreakdown
            byCategory={summary.byCategory}
            totalExpense={summary.totalExpense}
          />
        </div>

        <TransactionList
          transactions={transactions}
          filters={filters}
          onFilterChange={setFilters}
          onDelete={handleDelete}
          loading={loading}
        />
      </div>
    </div>
  );
}
