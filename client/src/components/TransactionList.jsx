import { CATEGORIES, formatCurrency } from '../constants.js';

function exportToCsv(transactions) {
  const header = ['Date', 'Title', 'Type', 'Category', 'Amount'];
  const escapeCell = (value) => `"${String(value).replace(/"/g, '""')}"`;

  const rows = transactions.map((tx) =>
    [tx.date, tx.title, tx.type, tx.category, tx.amount].map(escapeCell).join(',')
  );

  const csvContent = [header.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = 'transactions.csv';
  link.click();
  URL.revokeObjectURL(url);
}

export default function TransactionList({
  transactions,
  filters,
  onFilterChange,
  onDelete,
  loading,
}) {
  return (
    <div className="card">
      <div className="toolbar">
        <h2 style={{ margin: 0 }}>Recent Transactions</h2>

        <div className="filters">
          <select
            aria-label="Filter by type"
            value={filters.type}
            onChange={(e) => onFilterChange({ ...filters, type: e.target.value })}
          >
            <option value="all">All Types</option>
            <option value="expense">Expenses</option>
            <option value="income">Income</option>
          </select>

          <select
            aria-label="Filter by category"
            value={filters.category}
            onChange={(e) => onFilterChange({ ...filters, category: e.target.value })}
          >
            <option value="all">All Categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-secondary"
            disabled={transactions.length === 0}
            onClick={() => exportToCsv(transactions)}
          >
            Export CSV
          </button>
        </div>
      </div>

      {loading ? (
        <div className="empty-state">Loading transactions...</div>
      ) : transactions.length === 0 ? (
        <div className="empty-state">
          No transactions match your filter yet. Add one on the left!
        </div>
      ) : (
        <ul className="tx-list">
          {transactions.map((tx) => (
            <li key={tx.id} className="tx-item">
              <div>
                <div className="tx-title">{tx.title}</div>
                <div className="tx-meta">
                  {tx.date} · <span className={`badge ${tx.type}`}>{tx.category}</span>
                </div>
              </div>

              <div className="tx-right">
                <span className={`tx-amount ${tx.type}`}>
                  {tx.type === 'income' ? '+' : '-'}
                  {formatCurrency(tx.amount)}
                </span>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => onDelete(tx.id)}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
