import { formatCurrency } from '../constants.js';

export default function SummaryCards({ summary }) {
  return (
    <section className="summary-grid" aria-label="Account summary">
      <div className="card">
        <div className="stat-label">Net Balance</div>
        <div className="stat-value">{formatCurrency(summary.balance)}</div>
      </div>

      <div className="card">
        <div className="stat-label">Total Income</div>
        <div className="stat-value income">{formatCurrency(summary.totalIncome)}</div>
      </div>

      <div className="card">
        <div className="stat-label">Total Expenses</div>
        <div className="stat-value expense">{formatCurrency(summary.totalExpense)}</div>
      </div>
    </section>
  );
}
