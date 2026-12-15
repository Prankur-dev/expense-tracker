import { formatCurrency } from '../constants.js';

export default function InsightsStrip({ summary, budgets, selectedMonth }) {
  const topCategory = summary.byCategory?.[0];
  const topPct =
    topCategory && summary.totalExpense > 0
      ? Math.round((topCategory.total / summary.totalExpense) * 100)
      : 0;

  let momLabel = 'Select a month to compare';
  let momTone = 'neutral';
  if (selectedMonth !== 'all' && summary.previousMonthExpense !== null) {
    const prev = summary.previousMonthExpense;
    if (prev === 0 && summary.totalExpense > 0) {
      momLabel = `First spending month (${formatCurrency(summary.totalExpense)})`;
    } else if (prev > 0) {
      const diffPct = Math.round(((summary.totalExpense - prev) / prev) * 100);
      if (diffPct > 0) {
        momLabel = `Spending up ${diffPct}% vs last month`;
        momTone = 'expense';
      } else if (diffPct < 0) {
        momLabel = `Spending down ${Math.abs(diffPct)}% vs last month`;
        momTone = 'income';
      } else {
        momLabel = 'Spending same as last month';
      }
    } else {
      momLabel = 'No expenses last month or this month';
    }
  }

  const exceededCount = budgets.filter((b) => b.status === 'exceeded').length;
  const warningCount = budgets.filter((b) => b.status === 'warning').length;
  let budgetLabel = 'No monthly budgets set';
  let budgetTone = 'neutral';
  if (selectedMonth === 'all') {
    budgetLabel = 'All-time overview active';
  } else if (budgets.length > 0) {
    if (exceededCount > 0) {
      budgetLabel = `${exceededCount} budget(s) exceeded`;
      budgetTone = 'expense';
    } else if (warningCount > 0) {
      budgetLabel = `${warningCount} budget(s) near limit`;
      budgetTone = 'warning';
    } else {
      budgetLabel = `All ${budgets.length} budget(s) on track`;
      budgetTone = 'income';
    }
  }

  return (
    <div className="insights-strip" aria-label="Spending insights">
      <div className="insight-chip">
        <span className="insight-label">Top Category</span>
        <strong className="tabular">
          {topCategory
            ? `${topCategory.category} (${topPct}% · ${formatCurrency(topCategory.total)})`
            : 'No expenses yet'}
        </strong>
      </div>

      <div className={`insight-chip ${momTone}`}>
        <span className="insight-label">Month-over-Month</span>
        <strong>{momLabel}</strong>
      </div>

      <div className={`insight-chip ${budgetTone}`}>
        <span className="insight-label">Budget Health</span>
        <strong>{budgetLabel}</strong>
      </div>
    </div>
  );
}
