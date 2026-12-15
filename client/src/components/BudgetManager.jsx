import { useState } from 'react';
import { CATEGORIES, formatCurrency, getCategoryMeta } from '../constants.js';
import { TrashIcon } from './Icons.jsx';

const EXPENSE_CATEGORIES = CATEGORIES.filter(
  (c) => c !== 'Salary' && c !== 'Freelance'
);

export default function BudgetManager({
  budgets,
  selectedMonth,
  onSaveBudget,
  onDeleteBudget,
}) {
  const [category, setCategory] = useState('Food');
  const [limit, setLimit] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  if (selectedMonth === 'all') {
    return (
      <div className="card">
        <h2 className="card-title">Monthly Budgets</h2>
        <div className="empty-state">
          Select a specific month above to set and track category budgets.
        </div>
      </div>
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    const monthlyLimit = Number(limit);
    if (!Number.isFinite(monthlyLimit) || monthlyLimit <= 0) {
      setFormError('Enter a positive budget limit.');
      return;
    }

    setSaving(true);
    try {
      await onSaveBudget({
        category,
        month: selectedMonth,
        monthlyLimit,
      });
      setLimit('');
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="card">
      <div className="toolbar" style={{ marginBottom: '0.85rem' }}>
        <h2 className="card-title" style={{ margin: 0 }}>
          Monthly Budgets
        </h2>
        <span className="count-badge">{selectedMonth}</span>
      </div>

      {formError && <div className="error-banner">{formError}</div>}

      <form className="budget-form" onSubmit={handleSubmit}>
        <select
          aria-label="Budget category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {EXPENSE_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <div className="input-prefix-wrap">
          <span className="input-prefix">₹</span>
          <input
            type="number"
            step="1"
            min="1"
            aria-label="Monthly budget limit"
            placeholder="Limit"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
          />
        </div>

        <button className="btn btn-secondary" type="submit" disabled={saving}>
          {saving ? '...' : 'Set'}
        </button>
      </form>

      {budgets.length === 0 ? (
        <div className="empty-state" style={{ padding: '1rem 0.5rem' }}>
          No budgets set for {selectedMonth}. Set a category cap above!
        </div>
      ) : (
        <div className="budget-list">
          {budgets.map((item) => {
            const meta = getCategoryMeta(item.category);
            const barWidth = Math.min(item.percentUsed, 100);
            const statusText =
              item.status === 'exceeded'
                ? `${formatCurrency(Math.abs(item.remaining))} over`
                : `${formatCurrency(item.remaining)} left`;

            return (
              <div key={item.id} className="budget-item">
                <div className="bar-header">
                  <span className="bar-label">
                    <span className="color-dot" style={{ background: meta.color }} />
                    {item.category}
                  </span>

                  <div className="budget-right">
                    <span className={`budget-badge ${item.status}`}>
                      {item.percentUsed}% · {statusText}
                    </span>
                    <button
                      type="button"
                      className="btn-icon-danger"
                      aria-label={`Remove ${item.category} budget`}
                      onClick={() => onDeleteBudget(item.id)}
                    >
                      <TrashIcon size={13} />
                    </button>
                  </div>
                </div>

                <div className="bar-track">
                  <div
                    className={`bar-fill budget-fill-${item.status}`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>

                <div className="budget-sub tabular">
                  Spent {formatCurrency(item.spent)} of {formatCurrency(item.monthlyLimit)}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
