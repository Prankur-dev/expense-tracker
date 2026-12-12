import { formatCurrency } from '../constants.js';
import { TargetIcon, TrendDownIcon, TrendUpIcon, WalletIcon } from './Icons.jsx';

export default function SummaryCards({ summary, transactionCount }) {
  const savingsRate =
    summary.totalIncome > 0
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(((summary.totalIncome - summary.totalExpense) / summary.totalIncome) * 100)
          )
        )
      : 0;

  return (
    <section className="summary-grid" aria-label="Account summary">
      <div className="card hero-card">
        <div className="stat-top">
          <span className="stat-label">Net Balance</span>
          <span className="stat-icon" aria-hidden="true">
            <WalletIcon />
          </span>
        </div>
        <div className="stat-value tabular">{formatCurrency(summary.balance)}</div>
        <div className="stat-sub">{transactionCount} visible transactions</div>
      </div>

      <div className="card">
        <div className="stat-top">
          <span className="stat-label">Total Income</span>
          <span className="stat-icon income" aria-hidden="true">
            <TrendUpIcon />
          </span>
        </div>
        <div className="stat-value income tabular">{formatCurrency(summary.totalIncome)}</div>
        <div className="stat-sub">Total money earned</div>
      </div>

      <div className="card">
        <div className="stat-top">
          <span className="stat-label">Total Expenses</span>
          <span className="stat-icon expense" aria-hidden="true">
            <TrendDownIcon />
          </span>
        </div>
        <div className="stat-value expense tabular">{formatCurrency(summary.totalExpense)}</div>
        <div className="stat-sub">Total money spent</div>
      </div>

      <div className="card">
        <div className="stat-top">
          <span className="stat-label">Savings Rate</span>
          <span className="stat-icon" aria-hidden="true">
            <TargetIcon />
          </span>
        </div>
        <div className="stat-value tabular">{savingsRate}%</div>
        <div className="mini-progress" aria-hidden="true">
          <div className="mini-progress-fill" style={{ width: `${savingsRate}%` }} />
        </div>
        <div className="stat-sub">
          {summary.totalIncome > 0 ? 'Of income retained' : 'Add income to track'}
        </div>
      </div>
    </section>
  );
}
