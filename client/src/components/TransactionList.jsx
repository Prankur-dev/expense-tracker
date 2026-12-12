import { useMemo, useState } from 'react';
import { CATEGORIES, formatCurrency, getCategoryMeta } from '../constants.js';
import { DownloadIcon, SearchIcon, TrashIcon } from './Icons.jsx';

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
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  const visibleTransactions = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = query
      ? transactions.filter(
          (tx) =>
            tx.title.toLowerCase().includes(query) ||
            tx.category.toLowerCase().includes(query)
        )
      : transactions;

    if (sortBy === 'highest') {
      return [...filtered].sort((a, b) => b.amount - a.amount);
    }
    return filtered;
  }, [transactions, search, sortBy]);

  return (
    <div className="card">
      <div className="toolbar">
        <h2 className="card-title" style={{ margin: 0 }}>
          Recent Activity
          <span className="count-badge tabular">{visibleTransactions.length}</span>
        </h2>

        <button
          type="button"
          className="btn btn-secondary"
          disabled={visibleTransactions.length === 0}
          onClick={() => exportToCsv(visibleTransactions)}
        >
          <DownloadIcon />
          Export CSV
        </button>
      </div>

      <div className="search-row">
        <div className="search-input-wrap">
          <span className="search-icon" aria-hidden="true">
            <SearchIcon />
          </span>
          <input
            type="search"
            aria-label="Search transactions"
            placeholder="Search title or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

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

        <select
          aria-label="Sort transactions"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
        >
          <option value="newest">Newest</option>
          <option value="highest">Highest</option>
        </select>
      </div>

      {loading ? (
        <div className="empty-state">Loading transactions...</div>
      ) : visibleTransactions.length === 0 ? (
        <div className="empty-state">
          No transactions match your search or filter. Add one on the left!
        </div>
      ) : (
        <ul className="tx-list">
          {visibleTransactions.map((tx) => {
            const meta = getCategoryMeta(tx.category);
            return (
              <li key={tx.id} className="tx-item">
                <div className="tx-left">
                  <div
                    className="tx-avatar"
                    style={{
                      background: `${meta.color}22`,
                      color: meta.color,
                      border: `1px solid ${meta.color}40`,
                    }}
                    aria-hidden="true"
                  >
                    {meta.short}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="tx-title">{tx.title}</div>
                    <div className="tx-meta">
                      <span className="color-dot" style={{ background: meta.color }} />
                      <span>{tx.category}</span>
                      <span>·</span>
                      <span>{tx.date}</span>
                    </div>
                  </div>
                </div>

                <div className="tx-right">
                  <span className={`tx-amount tabular ${tx.type}`}>
                    {tx.type === 'income' ? '+' : '-'}
                    {formatCurrency(tx.amount)}
                  </span>
                  <button
                    type="button"
                    className="btn-icon-danger"
                    title="Delete transaction"
                    aria-label={`Delete ${tx.title}`}
                    onClick={() => onDelete(tx.id)}
                  >
                    <TrashIcon />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
