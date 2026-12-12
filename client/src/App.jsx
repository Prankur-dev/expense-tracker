import { useCallback, useEffect, useState } from 'react';
import {
  createTransaction,
  deleteTransaction,
  fetchSummary,
  fetchTransactions,
} from './api.js';
import SummaryCards from './components/SummaryCards.jsx';
import TransactionForm from './components/TransactionForm.jsx';
import CategoryBreakdown from './components/CategoryBreakdown.jsx';
import TransactionList from './components/TransactionList.jsx';
import { MoonIcon, SunIcon, WalletIcon } from './components/Icons.jsx';

export default function App() {
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState({
    totalIncome: 0,
    totalExpense: 0,
    balance: 0,
    byCategory: [],
  });
  const [filters, setFilters] = useState({ type: 'all', category: 'all' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [theme, setTheme] = useState(
    () => localStorage.getItem('expenseflow-theme') || 'dark'
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('expenseflow-theme', theme);
  }, [theme]);

  const loadDashboard = useCallback(async () => {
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
      setError(err.message || 'Could not reach the backend server.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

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
      setError(err.message || 'Could not delete transaction.');
    }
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
            <p>Personal Finance &amp; Budget Dashboard</p>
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
