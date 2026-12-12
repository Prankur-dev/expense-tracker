import { formatCurrency } from '../constants.js';

export default function CategoryBreakdown({ byCategory, totalExpense }) {
  return (
    <div className="card">
      <h2>Spending by Category</h2>

      {byCategory.length === 0 ? (
        <div className="empty-state">Add an expense to see your category breakdown.</div>
      ) : (
        byCategory.map((item) => {
          const percent =
            totalExpense > 0 ? Math.round((item.total / totalExpense) * 100) : 0;

          return (
            <div key={item.category} className="bar-row">
              <div className="bar-header">
                <span>
                  {item.category} ({percent}%)
                </span>
                <strong>{formatCurrency(item.total)}</strong>
              </div>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: `${percent}%` }} />
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
