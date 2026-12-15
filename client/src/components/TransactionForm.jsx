import { useEffect, useState } from 'react';
import { CATEGORIES, getCategoryMeta } from '../constants.js';
import { PlusIcon } from './Icons.jsx';

const getToday = () => new Date().toISOString().slice(0, 10);

export default function TransactionForm({
  onSave,
  editingTransaction,
  onCancelEdit,
}) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState('expense');
  const [category, setCategory] = useState('Food');
  const [date, setDate] = useState(getToday());
  const [notes, setNotes] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (editingTransaction) {
      setTitle(editingTransaction.title);
      setAmount(String(editingTransaction.amount));
      setType(editingTransaction.type);
      setCategory(editingTransaction.category);
      setDate(editingTransaction.date);
      setNotes(editingTransaction.notes || '');
      setIsRecurring(Boolean(editingTransaction.isRecurring));
      setFormError('');
    } else {
      setTitle('');
      setAmount('');
      setNotes('');
      setIsRecurring(false);
    }
  }, [editingTransaction]);

  function handleTypeSwitch(nextType) {
    setType(nextType);
    if (nextType === 'income' && category === 'Food') {
      setCategory('Salary');
    } else if (nextType === 'expense' && category === 'Salary') {
      setCategory('Food');
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    if (!title.trim()) {
      setFormError('Please enter a title.');
      return;
    }
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError('Please enter a positive amount.');
      return;
    }

    setSubmitting(true);
    try {
      await onSave(
        {
          title: title.trim(),
          amount: parsedAmount,
          type,
          category,
          date,
          notes: notes.trim(),
          isRecurring,
        },
        editingTransaction?.id
      );

      if (!editingTransaction) {
        setTitle('');
        setAmount('');
        setNotes('');
        setIsRecurring(false);
      }
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={`card ${editingTransaction ? 'editing-card' : ''}`}>
      <div className="toolbar" style={{ marginBottom: '0.85rem' }}>
        <h2 className="card-title" style={{ margin: 0 }}>
          {editingTransaction ? 'Edit Transaction' : 'New Transaction'}
        </h2>
        {editingTransaction && (
          <button type="button" className="btn btn-secondary" onClick={onCancelEdit}>
            Cancel
          </button>
        )}
      </div>

      {formError && <div className="error-banner">{formError}</div>}

      <div className="segmented" role="group" aria-label="Transaction type">
        <button
          type="button"
          className={`seg-btn ${type === 'expense' ? 'active-expense' : ''}`}
          onClick={() => handleTypeSwitch('expense')}
        >
          Expense
        </button>
        <button
          type="button"
          className={`seg-btn ${type === 'income' ? 'active-income' : ''}`}
          onClick={() => handleTypeSwitch('income')}
        >
          Income
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="tx-title">Title</label>
          <input
            id="tx-title"
            type="text"
            placeholder={type === 'income' ? 'e.g., Monthly Salary' : 'e.g., Coffee or Rent'}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="tx-amount">Amount (INR)</label>
            <div className="input-prefix-wrap">
              <span className="input-prefix">₹</span>
              <input
                id="tx-amount"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="500.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="tx-date">Date</label>
            <input
              id="tx-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
        </div>

        <div className="form-group">
          <label>Category</label>
          <div className="chip-grid" role="group" aria-label="Select category">
            {CATEGORIES.map((item) => {
              const meta = getCategoryMeta(item);
              const active = category === item;
              return (
                <button
                  key={item}
                  type="button"
                  className={`cat-chip ${active ? 'active' : ''}`}
                  style={{ '--chip-color': meta.color }}
                  onClick={() => setCategory(item)}
                >
                  <span className="color-dot" style={{ background: meta.color }} />
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="tx-notes">Notes (optional)</label>
          <input
            id="tx-notes"
            type="text"
            maxLength={250}
            placeholder="Add context (e.g., split with roommate)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={isRecurring}
            onChange={(e) => setIsRecurring(e.target.checked)}
          />
          <span>Recurring monthly entry (rent, salary, bills)</span>
        </label>

        <button className="btn btn-primary" type="submit" disabled={submitting}>
          <PlusIcon />
          {submitting
            ? 'Saving...'
            : editingTransaction
              ? 'Save Changes'
              : type === 'income'
                ? 'Add Income'
                : 'Add Expense'}
        </button>
      </form>
    </div>
  );
}
