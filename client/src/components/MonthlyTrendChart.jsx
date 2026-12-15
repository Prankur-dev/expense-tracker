import { formatCurrency } from '../constants.js';

function shortMonthLabel(yyyyMm) {
  const [year, month] = yyyyMm.split('-');
  const date = new Date(Number(year), Number(month) - 1, 1);
  return date.toLocaleString('en-US', { month: 'short' });
}

export default function MonthlyTrendChart({ monthlyTrend }) {
  const maxVal = Math.max(
    1,
    ...monthlyTrend.flatMap((m) => [m.income, m.expense])
  );

  return (
    <div className="card">
      <div className="toolbar" style={{ marginBottom: '0.85rem' }}>
        <h2 className="card-title" style={{ margin: 0 }}>
          6-Month Cashflow Trend
        </h2>
        <div className="trend-legend">
          <span>
            <span className="color-dot" style={{ background: 'var(--income)' }} />
            Income
          </span>
          <span>
            <span className="color-dot" style={{ background: 'var(--expense)' }} />
            Expenses
          </span>
        </div>
      </div>

      {monthlyTrend.length === 0 ? (
        <div className="empty-state">
          Add transactions across dates to see your monthly cashflow trend.
        </div>
      ) : (
        <div className="trend-grid" role="img" aria-label="Monthly income vs expense chart">
          {monthlyTrend.map((m) => {
            const incomePct = Math.round((m.income / maxVal) * 100);
            const expensePct = Math.round((m.expense / maxVal) * 100);

            return (
              <div key={m.month} className="trend-col">
                <div className="trend-bars">
                  <div
                    className="trend-bar income"
                    style={{ height: `${Math.max(incomePct, m.income > 0 ? 6 : 0)}%` }}
                    title={`${m.month} Income: ${formatCurrency(m.income)}`}
                  />
                  <div
                    className="trend-bar expense"
                    style={{ height: `${Math.max(expensePct, m.expense > 0 ? 6 : 0)}%` }}
                    title={`${m.month} Expenses: ${formatCurrency(m.expense)}`}
                  />
                </div>
                <div className="trend-label">{shortMonthLabel(m.month)}</div>
                <div className="trend-net tabular">
                  {formatCurrency(m.income - m.expense)}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
