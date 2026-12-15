import { useCallback, useEffect, useState } from 'react';
import {
  applyRecurringTransactions,
  clearToken,
  contributeToGoal,
  createGoal,
  createTransaction,
  deleteBudget,
  deleteGoal,
  deleteTransaction,
  fetchBudgets,
  fetchCurrentUser,
  fetchGoals,
  fetchSummary,
  fetchTransactions,
  getSavedToken,
  importTransactionsBatch,
  saveBudget,
  saveToken,
  updateTransaction,
} from './api.js';
import SummaryCards from './components/SummaryCards.jsx';
import TransactionForm from './components/TransactionForm.jsx';
import CategoryBreakdown from './components/CategoryBreakdown.jsx';
import TransactionList from './components/TransactionList.jsx';
import BudgetManager from './components/BudgetManager.jsx';
import MonthlyTrendChart from './components/MonthlyTrendChart.jsx';
import SavingsGoals from './components/SavingsGoals.jsx';
import InsightsStrip from './components/InsightsStrip.jsx';
import ProfileModal from './components/ProfileModal.jsx';
import AuthForm from './components/AuthForm.jsx';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  LogOutIcon,
  MoonIcon,
  SunIcon,
  WalletIcon,
} from './components/Icons.jsx';

const getCurrentMonth = () => new Date().toISOString().slice(0, 7);

function shiftMonth(yyyyMm, delta) {
  const [yearStr, monthStr] = yyyyMm.split('-');
  const d = new Date(Number(yearStr), Number(monthStr) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(() => Boolean(getSavedToken()));
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth);
  const [transactions, setTransactions] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [goals, setGoals] = useState([]);
  const [summary, setSummary] = useState({
    totalIncome: 0,
    totalExpense: 0,
    balance: 0,
    byCategory: [],
    monthlyTrend: [],
  });
  const [filters, setFilters] = useState({ type: 'all', category: 'all' });
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [theme, setTheme] = useState(
    () => localStorage.getItem('expenseflow-theme') || 'dark'
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('expenseflow-theme', theme);
  }, [theme]);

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
    setBudgets([]);
    setGoals([]);
    setEditingTransaction(null);
    setSummary({
      totalIncome: 0,
      totalExpense: 0,
      balance: 0,
      byCategory: [],
      monthlyTrend: [],
    });
    setError('');
    setNotice('');
  }, []);

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [txList, summaryData, budgetList, goalList] = await Promise.all([
        fetchTransactions(filters, selectedMonth),
        fetchSummary(selectedMonth),
        selectedMonth !== 'all' ? fetchBudgets(selectedMonth) : Promise.resolve([]),
        fetchGoals(),
      ]);
      setTransactions(txList);
      setSummary(summaryData);
      setBudgets(budgetList);
      setGoals(goalList);
    } catch (err) {
      if (err.status === 401) {
        handleLogout();
        return;
      }
      setError(err.message || 'Could not reach the backend server.');
    } finally {
      setLoading(false);
    }
  }, [filters, selectedMonth, user, handleLogout]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  function handleAuthenticated({ token, user: nextUser }) {
    saveToken(token);
    setUser(nextUser);
  }

  async function handleSaveTransaction(payload, editingId) {
    setNotice('');
    if (editingId) {
      await updateTransaction(editingId, payload);
      setEditingTransaction(null);
      setNotice('Transaction updated.');
    } else {
      await createTransaction(payload);
    }
    await loadDashboard();
  }

  async function handleDeleteTransaction(id) {
    setError('');
    setNotice('');
    try {
      await deleteTransaction(id);
      if (editingTransaction?.id === id) {
        setEditingTransaction(null);
      }
      await loadDashboard();
    } catch (err) {
      if (err.status === 401) {
        handleLogout();
        return;
      }
      setError(err.message || 'Could not delete transaction.');
    }
  }

  async function handleApplyRecurring() {
    if (selectedMonth === 'all') return;
    setError('');
    setNotice('');
    try {
      const res = await applyRecurringTransactions(selectedMonth);
      setNotice(
        res.copiedCount > 0
          ? `Copied ${res.copiedCount} recurring transaction(s) from last month.`
          : 'No new recurring transactions to copy from last month.'
      );
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveBudget(payload) {
    await saveBudget(payload);
    await loadDashboard();
  }

  async function handleDeleteBudget(id) {
    setError('');
    try {
      await deleteBudget(id);
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleImportCsv(rows, parseError) {
    setError('');
    setNotice('');
    if (parseError) {
      setError(parseError);
      return;
    }
    try {
      const res = await importTransactionsBatch(rows);
      setNotice(`Imported ${res.importedCount} transaction(s) from CSV.`);
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateGoal(payload) {
    await createGoal(payload);
    await loadDashboard();
  }

  async function handleContributeGoal(id, amount) {
    setError('');
    try {
      await contributeToGoal(id, amount);
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteGoal(id) {
    setError('');
    try {
      await deleteGoal(id);
      await loadDashboard();
    } catch (err) {
      setError(err.message);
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
          <div className="month-bar" role="group" aria-label="Select month">
            <button
              type="button"
              className="month-nav-btn"
              title="Previous month"
              aria-label="Previous month"
              onClick={() =>
                setSelectedMonth((prev) =>
                  prev === 'all' ? getCurrentMonth() : shiftMonth(prev, -1)
                )
              }
            >
              <ChevronLeftIcon />
            </button>

            <input
              type="month"
              className="month-input"
              aria-label="Active month"
              value={selectedMonth === 'all' ? '' : selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value || 'all')}
            />

            <button
              type="button"
              className="month-nav-btn"
              title="Next month"
              aria-label="Next month"
              onClick={() =>
                setSelectedMonth((prev) =>
                  prev === 'all' ? getCurrentMonth() : shiftMonth(prev, 1)
                )
              }
            >
              <ChevronRightIcon />
            </button>

            <button
              type="button"
              className={`month-all-btn ${selectedMonth === 'all' ? 'active' : ''}`}
              onClick={() =>
                setSelectedMonth((prev) =>
                  prev === 'all' ? getCurrentMonth() : 'all'
                )
              }
            >
              All Time
            </button>
          </div>

          <span className={`status-pill ${error ? 'offline' : ''}`}>
            <span className="status-dot" />
            {error ? 'Offline' : 'Live'}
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
            className="user-pill-btn"
            title="Edit your display name"
            onClick={() => setProfileOpen(true)}
          >
            <span className="user-avatar-dot">
              {user.name.slice(0, 1).toUpperCase()}
            </span>
            <span>{user.name}</span>
          </button>

          <button type="button" className="theme-toggle" onClick={handleLogout}>
            <LogOutIcon />
            Log Out
          </button>
        </div>
      </header>

      {error && <div className="error-banner">{error}</div>}
      {notice && <div className="notice-banner">{notice}</div>}

      <SummaryCards summary={summary} transactionCount={transactions.length} />

      <InsightsStrip
        summary={summary}
        budgets={budgets}
        selectedMonth={selectedMonth}
      />

      {profileOpen && (
        <ProfileModal
          user={user}
          onUpdated={({ token, user: nextUser }) => {
            saveToken(token);
            setUser(nextUser);
            setNotice('Profile name updated.');
          }}
          onClose={() => setProfileOpen(false)}
        />
      )}

      <div className="main-grid">
        <div className="stack">
          <TransactionForm
            onSave={handleSaveTransaction}
            editingTransaction={editingTransaction}
            onCancelEdit={() => setEditingTransaction(null)}
          />
          <BudgetManager
            budgets={budgets}
            selectedMonth={selectedMonth}
            onSaveBudget={handleSaveBudget}
            onDeleteBudget={handleDeleteBudget}
          />
          <CategoryBreakdown
            byCategory={summary.byCategory}
            totalExpense={summary.totalExpense}
          />
        </div>

        <div className="stack">
          <MonthlyTrendChart monthlyTrend={summary.monthlyTrend} />
          <SavingsGoals
            goals={goals}
            onCreateGoal={handleCreateGoal}
            onContribute={handleContributeGoal}
            onDeleteGoal={handleDeleteGoal}
          />
          <TransactionList
            transactions={transactions}
            filters={filters}
            onFilterChange={setFilters}
            onEdit={(tx) => setEditingTransaction(tx)}
            onDelete={handleDeleteTransaction}
            onApplyRecurring={handleApplyRecurring}
            onImportCsv={handleImportCsv}
            selectedMonth={selectedMonth}
            loading={loading}
          />
        </div>
      </div>
    </div>
  );
}
