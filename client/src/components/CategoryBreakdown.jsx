import { formatCurrency, getCategoryMeta } from '../constants.js';

export default function CategoryBreakdown({ byCategory, totalExpense }) {
  const radius = 66;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;
  const segments = byCategory.map((item) => {
    const fraction = totalExpense > 0 ? item.total / totalExpense : 0;
    const dashLength = fraction * circumference;
    const offset = -cumulativePercent * circumference;
    cumulativePercent += fraction;

    return {
      ...item,
      color: getCategoryMeta(item.category).color,
      dashArray: `${dashLength} ${circumference - dashLength}`,
      dashOffset: offset,
    };
  });

  return (
    <div className="card">
      <h2 className="card-title">Spending Breakdown</h2>

      {byCategory.length === 0 ? (
        <div className="empty-state">Add an expense to see your category chart.</div>
      ) : (
        <>
          <div className="donut-wrap">
            <svg className="donut-svg" viewBox="0 0 180 180" role="img" aria-label="Expense donut chart">
              <circle
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                stroke="var(--surface-subtle)"
                strokeWidth="22"
              />
              <g transform="rotate(-90 90 90)">
                {segments.map((seg) => (
                  <circle
                    key={seg.category}
                    cx="90"
                    cy="90"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="22"
                    strokeDasharray={seg.dashArray}
                    strokeDashoffset={seg.dashOffset}
                  />
                ))}
              </g>
              <text
                x="90"
                y="84"
                textAnchor="middle"
                fill="var(--muted)"
                fontSize="10"
                fontWeight="700"
                letterSpacing="1"
              >
                TOTAL SPENT
              </text>
              <text
                x="90"
                y="106"
                textAnchor="middle"
                fill="var(--text)"
                fontSize="16"
                fontWeight="800"
              >
                {formatCurrency(totalExpense)}
              </text>
            </svg>
          </div>

          {byCategory.map((item) => {
            const percent =
              totalExpense > 0 ? Math.round((item.total / totalExpense) * 100) : 0;
            const meta = getCategoryMeta(item.category);

            return (
              <div key={item.category} className="bar-row">
                <div className="bar-header">
                  <span className="bar-label">
                    <span className="color-dot" style={{ background: meta.color }} />
                    {item.category} ({percent}%)
                  </span>
                  <strong className="tabular">{formatCurrency(item.total)}</strong>
                </div>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{ width: `${percent}%`, background: meta.color }}
                  />
                </div>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
