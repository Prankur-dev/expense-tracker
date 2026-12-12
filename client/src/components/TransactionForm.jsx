import { useState } from 'react';
import { CATEGORIES, getCategoryMeta } from '../constants.js';
import { PlusIcon } from './Icons.jsx';

const getToday = () => new Date().toISOString().slice(0, 10);

export default function TransactionForm({ onAdd }) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState('expense');
  const [category, setCategory] = useState('Food');
  const [date, setDate] = useState(getToday());
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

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
      await onAdd({
        title: title.trim(),
        amount: parsedAmount,
        type,
        category,
        date,
      });
      setTitle('');
      setAmount('');
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card">
      <h2 className="card-title">New Transaction</h2>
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
            <label htmlFor="tx-amount">Amount</label>
            <div className="input-prefix-wrap">
              <span className="input-prefix">$</span>
              <input
                id="tx-amount"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="25.00"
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

        <button className="btn btn-primary" type="submit" disabled={submitting}>
          <PlusIcon />
          {submitting
            ? 'Saving...'
            : type === 'income'
              ? 'Add Income'
              : 'Add Expense'}
        </button>
      </form>
    </div>
  );
}
