import { useMemo, useRef, useState } from 'react';
import { CATEGORIES, formatCurrency, getCategoryMeta } from '../constants.js';
import { parseTransactionsCsv } from '../csv.js';
import {
  DownloadIcon,
  EditIcon,
  RepeatIcon,
  SearchIcon,
  TrashIcon,
  UploadIcon,
} from './Icons.jsx';

function exportToCsv(transactions) {
  const header = ['Date', 'Title', 'Type', 'Category', 'Amount', 'Recurring', 'Notes'];
  const escapeCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

  const rows = transactions.map((tx) =>
    [
      tx.date,
      tx.title,
      tx.type,
      tx.category,
      tx.amount,
      tx.isRecurring ? 'Yes' : 'No',
      tx.notes || '',
    ]
      .map(escapeCell)
      .join(',')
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
  onEdit,
  onDelete,
  onApplyRecurring,
  onImportCsv,
  selectedMonth,
  loading,
}) {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const fileInputRef = useRef(null);

  const visibleTransactions = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = query
      ? transactions.filter(
          (tx) =>
            tx.title.toLowerCase().includes(query) ||
            tx.category.toLowerCase().includes(query) ||
            (tx.notes && tx.notes.toLowerCase().includes(query))
        )
      : transactions;

    if (sortBy === 'highest') {
      return [...filtered].sort((a, b) => b.amount - a.amount);
    }
    return filtered;
  }, [transactions, search, sortBy]);

  async function handleFileSelect(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const text = await file.text();
    const parsedRows = parseTransactionsCsv(text);
    await onImportCsv(parsedRows);
  }

  return (
    <div className="card">
      <div className="toolbar">
        <h2 className="card-title" style={{ margin: 0 }}>
          Activity
          <span className="count-badge tabular">{visibleTransactions.length}</span>
        </h2>

        <div className="toolbar-actions">
          {selectedMonth !== 'all' && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onApplyRecurring}
              title="Copy recurring transactions from last month"
            >
              <RepeatIcon />
              Copy Recurring
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            style={{ display: 'none' }}
            onChange={(e) => {
              handleFileSelect(e).catch((err) => onImportCsv(null, err.message));
            }}
          />

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileInputRef.current?.click()}
            title="Import transactions from a CSV file"
          >
            <UploadIcon />
            Import CSV
          </button>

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
      </div>

      <div className="search-row">
        <div className="search-input-wrap">
          <span className="search-icon" aria-hidden="true">
            <SearchIcon />
          </span>
          <input
            type="search"
            aria-label="Search transactions"
            placeholder="Search title, category, or note..."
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
          No transactions for this filter or month yet. Add one on the left!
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
                    <div className="tx-title-row">
                      <span className="tx-title">{tx.title}</span>
                      {tx.isRecurring && (
                        <span className="recurring-pill" title="Recurring monthly">
                          <RepeatIcon size={11} />
                          Monthly
                        </span>
                      )}
                    </div>
                    <div className="tx-meta">
                      <span className="color-dot" style={{ background: meta.color }} />
                      <span>{tx.category}</span>
                      <span>·</span>
                      <span>{tx.date}</span>
                      {tx.notes && (
                        <>
                          <span>·</span>
                          <span className="tx-note">{tx.notes}</span>
                        </>
                      )}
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
                    className="btn-icon-muted"
                    title="Edit transaction"
                    aria-label={`Edit ${tx.title}`}
                    onClick={() => onEdit(tx)}
                  >
                    <EditIcon />
                  </button>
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
